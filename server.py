#!/usr/bin/env python3
"""
Tur-vKazan — HTTP Server with Calendar Booking + Admin Panel
Run: python3 server.py
Admin: http://localhost:8000/admin/
"""

import hashlib
import hmac
import http.server
import json
import os
import re
import secrets
import shutil
import subprocess
import threading
import time
import urllib.parse
import urllib.request
import uuid
import mimetypes
from datetime import datetime, timedelta
from pathlib import Path

from mail_utils import (
    build_booking_email,
    build_password_reset_email,
    generate_password,
    parse_recipients,
    rate_limit_ok,
    send_email,
    set_admin_password,
)

BASE_DIR = Path(__file__).parent

# ── Load .env file ──
def load_env():
    env_file = BASE_DIR / '.env'
    if env_file.exists():
        with open(env_file, 'r', encoding='utf-8') as f:
            for line in f:
                line = line.strip()
                if line and not line.startswith('#') and '=' in line:
                    key, value = line.split('=', 1)
                    os.environ.setdefault(key.strip(), value.strip())

load_env()

HOST = os.environ.get('HOST', '0.0.0.0')
PORT = int(os.environ.get('PORT', '8000'))

SMTP_HOST = os.environ.get('SMTP_HOST', 'smtp.mail.ru')
SMTP_PORT = int(os.environ.get('SMTP_PORT', '587'))
SMTP_LOGIN = os.environ.get('SMTP_LOGIN', '')
SMTP_PASSWORD = os.environ.get('SMTP_PASSWORD', '')
EMAIL_TO = os.environ.get('EMAIL_TO', 'tur-vkazan@mail.ru')
EMAIL_CC = os.environ.get('EMAIL_CC', '')
ADMIN_EMAIL = os.environ.get('ADMIN_EMAIL', 'tur-vkazan@mail.ru')
RATE_LIMIT_FILE = BASE_DIR / 'data' / 'rate-limit.json'

BOT_TOKEN = os.environ.get('BOT_TOKEN', '')
CHAT_ID = os.environ.get('CHAT_ID', '')
TELEGRAM_API = f'https://api.telegram.org/bot{BOT_TOKEN}/sendMessage'

BOOKINGS_FILE = os.environ.get('BOOKINGS_FILE', 'bookings.json')
LOG_FILE = os.environ.get('LOG_FILE', 'bookings.log')
TOURS_FILE = BASE_DIR / 'data' / 'tours.json'
BLOCKED_DATES_FILE = BASE_DIR / 'data' / 'blocked-dates.json'
HAND_MAINTAINED_SLUGS = frozenset({'obzornaya-kazan'})

_CYRILLIC_SLUG = {
    'а': 'a', 'б': 'b', 'в': 'v', 'г': 'g', 'д': 'd', 'е': 'e', 'ё': 'e', 'ж': 'zh', 'з': 'z',
    'и': 'i', 'й': 'y', 'к': 'k', 'л': 'l', 'м': 'm', 'н': 'n', 'о': 'o', 'п': 'p', 'р': 'r',
    'с': 's', 'т': 't', 'у': 'u', 'ф': 'f', 'х': 'h', 'ц': 'ts', 'ч': 'ch', 'ш': 'sh',
    'щ': 'sch', 'ъ': '', 'ы': 'y', 'ь': '', 'э': 'e', 'ю': 'yu', 'я': 'ya',
}

ADMIN_PASSWORD = os.environ.get('ADMIN_PASSWORD', '')
SESSION_SECRET = os.environ.get('ADMIN_SESSION_SECRET', ADMIN_PASSWORD or 'change-me-in-env')
SESSION_COOKIE = 'tvk_admin'
SESSION_MAX_AGE = 60 * 60 * 24 * 7

if not all([SMTP_LOGIN, SMTP_PASSWORD, EMAIL_TO, BOT_TOKEN, CHAT_ID]):
    print('⚠️  WARNING: Missing configuration in .env file!')
    print('Please copy .env.example to .env and fill in the values.')
if not ADMIN_PASSWORD:
    print('⚠️  WARNING: ADMIN_PASSWORD is not set — admin panel login is disabled.')

mimetypes.init()
mimetypes.add_type('image/webp', '.webp')


def read_json(path, default):
    path = Path(path)
    if not path.exists():
        return default
    try:
        with open(path, 'r', encoding='utf-8') as f:
            return json.load(f)
    except (json.JSONDecodeError, OSError):
        return default


def write_json(path, data):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=2)


BOOKING_STATUSES = {'new', 'contacted', 'confirmed', 'cancelled'}


def normalize_booking(booking):
    if not isinstance(booking, dict):
        booking = {}
    booking.setdefault('id', str(uuid.uuid4()))
    booking.setdefault('adminNote', '')
    booking.setdefault('source', 'site')
    if not booking.get('booking_time') and booking.get('time'):
        booking['booking_time'] = str(booking.get('time', '')).strip()
    status = str(booking.get('status') or '').strip() or 'new'
    if status not in BOOKING_STATUSES:
        status = 'new'
    booking['status'] = status
    return enrich_booking_meta(booking)


LONG_TOUR_HOURS = 4.0
MAX_SHORT_TOURS_PER_DAY = 2
EVENING_SLUGS = frozenset({'vechernyaya-kazan'})
_tours_by_name = None


def parse_duration_hours(text):
    raw = str(text or '').lower().replace(',', '.')
    match = re.search(r'(\d+(?:\.\d+)?)', raw)
    if not match:
        return 3.0
    value = float(match.group(1))
    if re.search(r'мин', raw) and not re.search(r'час', raw):
        return value / 60.0
    return value


def get_tours_by_name():
    global _tours_by_name
    if _tours_by_name is None:
        index = {}
        for tour in load_tours():
            name = (tour.get('tourName') or '').strip().lower()
            if name:
                index[name] = tour
        _tours_by_name = index
    return _tours_by_name


def resolve_tour_meta(tour_name):
    name = (tour_name or '').strip()
    lower = name.lower()
    tour = get_tours_by_name().get(lower)
    duration_str = (tour.get('duration') if tour else '') or ''
    slug = (tour.get('slug') if tour else '') or ''
    fit = (tour.get('fit') if tour else '') or ''
    hours = parse_duration_hours(duration_str)
    is_evening = (
        slug in EVENING_SLUGS
        or 'вечерн' in lower
        or 'вечерн' in fit.lower()
    )
    return {
        'hours': hours,
        'is_evening': is_evening,
        'slug': slug,
        'tourName': name,
    }


def enrich_booking_meta(booking):
    meta = resolve_tour_meta(booking.get('tour', ''))
    booking['durationHours'] = meta['hours']
    booking['isEvening'] = meta['is_evening']
    booking['slotKind'] = 'evening' if meta['is_evening'] else 'day'
    if meta['hours'] >= LONG_TOUR_HOURS:
        booking['slotKind'] = 'long'
    return booking


def booking_tour_meta(booking):
    if booking.get('durationHours') is not None:
        hours = float(booking.get('durationHours'))
        is_evening = bool(booking.get('isEvening')) or booking.get('slotKind') == 'evening'
        if booking.get('slotKind') == 'long' or hours >= LONG_TOUR_HOURS:
            return {'hours': hours, 'is_evening': False}
        return {'hours': hours, 'is_evening': is_evening}
    return resolve_tour_meta(booking.get('tour', ''))


def is_evening_booking(booking):
    if booking.get('slotKind') == 'evening':
        return True
    if booking.get('slotKind') in ('day', 'long'):
        return False
    return booking_tour_meta(booking).get('is_evening', False)


def summarize_slot_booking(booking):
    meta = booking_tour_meta(booking)
    kind = 'long' if meta['hours'] >= LONG_TOUR_HOURS else ('evening' if is_evening_booking(booking) else 'day')
    return {
        'id': booking.get('id'),
        'name': (booking.get('name') or '').strip() or '—',
        'tour': (booking.get('tour') or '').strip(),
        'status': booking.get('status', 'new'),
        'kind': kind,
    }


def empty_slot(kind):
    return {'filled': False, 'kind': kind}


def filled_slot(booking, kind=None):
    meta = booking_tour_meta(booking)
    slot_kind = kind or ('long' if meta['hours'] >= LONG_TOUR_HOURS else ('evening' if is_evening_booking(booking) else 'day'))
    return {
        'filled': True,
        'kind': slot_kind,
        'booking': summarize_slot_booking(booking),
    }


def analyze_day_schedule(date_str):
    if date_str in get_blocked_date_set():
        return {
            'blocked': True,
            'full': True,
            'top': empty_slot('blocked'),
            'bottom': empty_slot('blocked'),
            'bookings': [],
        }

    active = [
        booking for booking in load_bookings()
        if booking.get('date') == date_str and booking_blocks_date(booking)
    ]

    long_booking = next((b for b in active if booking_tour_meta(b)['hours'] >= LONG_TOUR_HOURS), None)
    if long_booking:
        slot = filled_slot(long_booking, 'long')
        return {
            'blocked': False,
            'full': True,
            'top': slot,
            'bottom': slot,
            'bookings': [summarize_slot_booking(long_booking)],
        }

    day_shorts = [b for b in active if booking_tour_meta(b)['hours'] < LONG_TOUR_HOURS and not is_evening_booking(b)]
    evening_shorts = [b for b in active if booking_tour_meta(b)['hours'] < LONG_TOUR_HOURS and is_evening_booking(b)]

    top = empty_slot('day')
    bottom = empty_slot('evening')

    if day_shorts:
        top = filled_slot(day_shorts[0], 'day')
    if evening_shorts:
        bottom = filled_slot(evening_shorts[0], 'evening')
    elif len(day_shorts) > 1:
        bottom = filled_slot(day_shorts[1], 'day')

    return {
        'blocked': False,
        'full': len(active) >= MAX_SHORT_TOURS_PER_DAY,
        'top': top,
        'bottom': bottom,
        'bookings': [summarize_slot_booking(b) for b in active],
    }


def get_calendar_slots_map():
    dates = set(get_blocked_date_set())
    for booking in load_bookings():
        if booking_blocks_date(booking):
            date_str = (booking.get('date') or '').strip()
            if date_str:
                dates.add(date_str)
    return {date_str: analyze_day_schedule(date_str) for date_str in dates}


def validate_booking_slot(booking_date, tour_name, exclude_id=None, force=False):
    if force:
        return None
    if not booking_date:
        return 'Укажите дату'
    if booking_date in get_blocked_date_set():
        return 'Эта дата закрыта (выходной).'

    meta = resolve_tour_meta(tour_name)
    existing = [
        booking for booking in load_bookings()
        if booking.get('date') == booking_date
        and booking_blocks_date(booking)
        and (not exclude_id or booking.get('id') != exclude_id)
    ]

    for booking in existing:
        if booking_tour_meta(booking)['hours'] >= LONG_TOUR_HOURS:
            return 'На этот день уже есть длинная экскурсия (от 4 ч).'

    hours = meta['hours']
    is_evening = meta['is_evening']

    if hours >= LONG_TOUR_HOURS:
        if existing:
            return 'Длинная экскурсия (от 4 ч) занимает весь день. Выберите другую дату.'
        return None

    shorts = [booking for booking in existing if booking_tour_meta(booking)['hours'] < LONG_TOUR_HOURS]
    if len(shorts) >= MAX_SHORT_TOURS_PER_DAY:
        return 'На этот день уже две экскурсии. Выберите другую дату.'

    if is_evening and any(is_evening_booking(booking) for booking in shorts):
        return 'Вечерняя экскурсия на этот день уже запланирована.'

    return None


def can_book_tour_on_date(booking_date, tour_name, exclude_id=None, force=False):
    return validate_booking_slot(booking_date, tour_name, exclude_id, force) is None


def date_has_any_availability(booking_date):
    state = analyze_day_schedule(booking_date)
    return not state['blocked'] and not state['full']


def load_bookings():
    raw = read_json(BOOKINGS_FILE, [])
    bookings = [normalize_booking(dict(item)) for item in raw if isinstance(item, dict)]
    if bookings != raw:
        write_json(BOOKINGS_FILE, bookings)
    return bookings


def booking_blocks_date(booking):
    return booking.get('status', 'new') != 'cancelled'


def save_bookings(bookings):
    write_json(BOOKINGS_FILE, bookings)


def save_booking(data):
    bookings = load_bookings()
    data.setdefault('id', str(uuid.uuid4()))
    bookings.append(data)
    save_bookings(bookings)


def mail_recipients():
    recipients = parse_recipients(EMAIL_TO) + parse_recipients(EMAIL_CC)
    return list(dict.fromkeys(recipients))


def send_booking_email(entry):
    try:
        subject, html_body, text_body = build_booking_email(entry)
        send_email(
            smtp_host=SMTP_HOST,
            smtp_port=SMTP_PORT,
            smtp_login=SMTP_LOGIN,
            smtp_password=SMTP_PASSWORD,
            mail_from=SMTP_LOGIN,
            recipients=mail_recipients(),
            subject=subject,
            html_body=html_body,
            text_body=text_body,
        )
        print(f'✓ Email отправлен: {entry.get("name", "")}')
    except Exception as e:
        print(f'Email send error: {e}')


def send_password_reset_email(new_password):
    try:
        subject, html_body, text_body = build_password_reset_email(new_password)
        send_email(
            smtp_host=SMTP_HOST,
            smtp_port=SMTP_PORT,
            smtp_login=SMTP_LOGIN,
            smtp_password=SMTP_PASSWORD,
            mail_from=SMTP_LOGIN,
            recipients=[ADMIN_EMAIL],
            subject=subject,
            html_body=html_body,
            text_body=text_body,
        )
        print(f'✓ Пароль отправлен на {ADMIN_EMAIL}')
    except Exception as e:
        print(f'Password reset email error: {e}')
        raise


def send_booking_telegram(name, phone, booking_date, booking_time='', tour='', guests='', telegram=''):
    try:
        parts = ['📩 <b>Новая заявка с сайта Tur-VKazan</b>', '', f'👤 <b>Имя:</b> {name}']
        if phone:
            parts.append(f'📞 <b>Телефон:</b> {phone}')
        if telegram:
            parts.append(f'✈️ <b>Telegram:</b> {telegram}')
        if booking_date:
            parts.append(f'📅 <b>Дата:</b> {booking_date}')
        if booking_time:
            parts.append(f'⏰ <b>Время:</b> {booking_time}')
        if tour:
            parts.append(f'🚐 <b>Интересует:</b> {tour}')
        if guests:
            parts.append(f'👥 <b>Гостей:</b> {guests}')
        parts.append('')
        parts.append(f'🕐 {datetime.now().strftime("%d.%m.%Y %H:%M")}')

        payload = json.dumps({
            'chat_id': CHAT_ID,
            'text': '\n'.join(parts),
            'parse_mode': 'HTML',
            'disable_web_page_preview': True,
        }).encode('utf-8')

        req = urllib.request.Request(
            TELEGRAM_API,
            data=payload,
            headers={'Content-Type': 'application/json'},
            method='POST',
        )
        with urllib.request.urlopen(req, timeout=8) as resp:
            result = json.loads(resp.read().decode('utf-8'))
            if result.get('ok'):
                print(f'✓ Telegram отправлено: {name}')
    except Exception as e:
        print(f'Telegram send error: {e}')


def dispatch_booking_notifications(entry):
    if not isinstance(entry, dict):
        return
    booking_time = (entry.get('booking_time') or entry.get('time') or '').strip()
    guests = entry.get('guests', '')
    if guests not in ('', None):
        guests = str(guests)
    send_booking_email(entry)
    send_booking_telegram(
        entry.get('name', ''),
        entry.get('phone', ''),
        entry.get('date', ''),
        booking_time,
        entry.get('tour', ''),
        guests,
        entry.get('telegram', ''),
    )


def load_blocked_dates():
    data = read_json(BLOCKED_DATES_FILE, [])
    if isinstance(data, list):
        return data
    return []


def save_blocked_dates(items):
    write_json(BLOCKED_DATES_FILE, items)


def load_tours():
    return read_json(TOURS_FILE, [])


def save_tours(tours):
    write_json(TOURS_FILE, tours)


def slugify(value):
    text = str(value or '').strip().lower()
    if not text:
        return ''
    parts = []
    for char in text:
        if char in _CYRILLIC_SLUG:
            parts.append(_CYRILLIC_SLUG[char])
        elif char.isascii() and char.isalnum():
            parts.append(char)
        elif char in ' -_':
            parts.append('-')
    slug = re.sub(r'-+', '-', ''.join(parts)).strip('-')
    return slug[:80]


def unique_tour_slug(base_slug, tours):
    slug = base_slug or 'tour'
    if not any(tour.get('slug') == slug for tour in tours):
        return slug
    index = 2
    while any(tour.get('slug') == f'{slug}-{index}' for tour in tours):
        index += 1
    return f'{slug}-{index}'


def make_tour_card(slug, payload):
    tour_name = (payload.get('tourName') or '').strip() or slug.replace('-', ' ').title()
    route_type = payload.get('routeType', 'van')
    if route_type not in ('van', 'walking', 'combo'):
        route_type = 'van'
    generate_page = payload.get('generatePage')
    if generate_page is None:
        generate_page = route_type != 'walking'
    audience = (payload.get('audience') or '').strip()
    if not audience:
        audience = 'до 7 гостей' if route_type == 'walking' else 'до 5 гостей'
    h1 = (payload.get('h1') or '').strip() or tour_name
    return {
        'slug': slug,
        'canonical': f'/{slug}',
        'routeType': route_type,
        'generatePage': bool(generate_page),
        'title': (payload.get('title') or '').strip() or f'{tour_name} | Тур в Казань',
        'description': (payload.get('description') or '').strip() or f'Индивидуальная экскурсия «{tour_name}» в Казани с гидом.',
        'h1': h1,
        'kicker': (payload.get('kicker') or '').strip() or 'Индивидуальная экскурсия',
        'heroImage': (payload.get('heroImage') or '').strip() or 'images/kazan.webp',
        'cardImage': (payload.get('cardImage') or '').strip() or 'images/kazan.webp',
        'tourName': tour_name,
        'badge': (payload.get('badge') or '').strip() or 'Маршрут',
        'duration': (payload.get('duration') or '').strip() or '3 ч',
        'price': (payload.get('price') or '').strip() or '10 000 ₽',
        'audience': audience,
        'fit': (payload.get('fit') or '').strip() or 'спокойный маршрут с гидом',
        'lead': (payload.get('lead') or '').strip() or f'Экскурсия «{tour_name}» — индивидуальный маршрут по Казани.',
        'seoText': (payload.get('seoText') or '').strip() or f'Маршрут «{tour_name}» подойдёт для индивидуальной поездки по Казани. Текст можно дополнить в админке.',
        'route': payload.get('route') if isinstance(payload.get('route'), list) else ['Старт у Казанского кремля', 'Основные точки маршрута', 'Фото-остановки'],
        'gallery': payload.get('gallery') if isinstance(payload.get('gallery'), list) else ['images/kazan.webp'],
        'advantages': payload.get('advantages') if isinstance(payload.get('advantages'), list) else [
            ['Живой гид', 'Рассказ в спокойном темпе без спешки.'],
            ['Индивидуально', f'Формат для вашей компании, {audience}.'],
        ],
        'faq': payload.get('faq') if isinstance(payload.get('faq'), list) else [
            ['Сколько длится экскурсия?', 'Продолжительность ориентировочная — уточним при бронировании.'],
            ['Где начинается маршрут?', 'Обычно у Казанского кремля, точку согласуем после заявки.'],
        ],
        'mapSrc': (payload.get('mapSrc') or '').strip(),
    }


def get_booked_dates():
    dates = set()
    for date_str, state in get_calendar_slots_map().items():
        if state.get('blocked'):
            continue
        if state.get('bookings'):
            dates.add(date_str)
    return dates


def get_blocked_date_set():
    dates = set()
    for item in load_blocked_dates():
        if isinstance(item, dict):
            d = item.get('date', '')
        else:
            d = str(item)
        if d and len(d) == 10:
            dates.add(d)
    return dates


def get_unavailable_dates():
    return get_booked_dates() | get_blocked_date_set()


def get_booked_slots():
    return get_calendar_slots_map()


def annotate_schedule_for_tour(schedule, tour_name):
    tour = (tour_name or '').strip()
    if not tour:
        return schedule
    annotated = {}
    for date_key, state in schedule.items():
        row = dict(state)
        row['availableForTour'] = can_book_tour_on_date(date_key, tour)
        annotated[date_key] = row
    return annotated


def build_month_availability(tour_name, year, month):
    """Per-day availability for a calendar month — same rules as validate_booking_slot."""
    tour = (tour_name or '').strip()
    today = datetime.now().date()
    blocked_set = get_blocked_date_set()
    availability = {}

    if month < 1 or month > 12:
        return availability

    cursor = datetime(year, month, 1).date()
    if month == 12:
        month_end = datetime(year + 1, 1, 1).date() - timedelta(days=1)
    else:
        month_end = datetime(year, month + 1, 1).date() - timedelta(days=1)

    while cursor <= month_end:
        date_key = cursor.strftime('%Y-%m-%d')
        is_blocked = date_key in blocked_set
        if cursor < today:
            availability[date_key] = {
                'available': False,
                'blocked': is_blocked,
                'reason': 'past',
            }
        elif is_blocked:
            availability[date_key] = {
                'available': False,
                'blocked': True,
                'reason': 'blocked',
            }
        elif tour:
            slot_error = validate_booking_slot(date_key, tour)
            availability[date_key] = {
                'available': slot_error is None,
                'blocked': False,
                'reason': None if slot_error is None else 'busy',
                'error': slot_error or '',
            }
        else:
            has_room = date_has_any_availability(date_key)
            availability[date_key] = {
                'available': has_room,
                'blocked': False,
                'reason': None if has_room else 'busy',
            }
        cursor += timedelta(days=1)

    return availability


def is_date_taken(booking_date, tour_name='', exclude_id=None, force=False):
    if not booking_date:
        return False
    if tour_name:
        return not can_book_tour_on_date(booking_date, tour_name, exclude_id, force)
    return not date_has_any_availability(booking_date)


def parse_iso_date(date_str):
    if not date_str or len(str(date_str)) != 10:
        return None
    try:
        return datetime.strptime(str(date_str), '%Y-%m-%d').date()
    except ValueError:
        return None


def parse_submitted_at(value):
    if not value:
        return None
    try:
        return datetime.strptime(str(value).strip(), '%d.%m.%Y %H:%M')
    except ValueError:
        return None


def compute_dashboard_stats():
    bookings = load_bookings()
    blocked = load_blocked_dates()
    tours_list = load_tours()
    today = datetime.now().date()
    week_end = today + timedelta(days=7)
    week_ago = today - timedelta(days=7)

    by_status = {status: 0 for status in BOOKING_STATUSES}
    for booking in bookings:
        status = booking.get('status', 'new')
        if status not in by_status:
            status = 'new'
        by_status[status] += 1

    active_bookings = [b for b in bookings if booking_blocks_date(b)]
    upcoming = []
    today_tours = 0
    week_tours = 0
    for booking in active_bookings:
        tour_date = parse_iso_date(booking.get('date'))
        if not tour_date:
            continue
        if tour_date == today:
            today_tours += 1
        if today <= tour_date <= week_end:
            week_tours += 1
        if tour_date >= today:
            upcoming.append(booking)
    upcoming.sort(key=lambda b: (b.get('date', ''), b.get('submitted_at', '')))

    tour_counts = {}
    for booking in bookings:
        name = (booking.get('tour') or '').strip() or 'Подберём маршрут'
        tour_counts[name] = tour_counts.get(name, 0) + 1
    popular = sorted(tour_counts.items(), key=lambda item: (-item[1], item[0]))[:6]

    received_today = 0
    received_week = 0
    for booking in bookings:
        submitted = parse_submitted_at(booking.get('submitted_at'))
        if not submitted:
            continue
        submitted_date = submitted.date()
        if submitted_date == today:
            received_today += 1
        if submitted_date >= week_ago:
            received_week += 1

    recent = sorted(
        bookings,
        key=lambda b: parse_submitted_at(b.get('submitted_at')) or datetime.min,
        reverse=True,
    )[:8]

    seo_pages = 0
    walking_count = 0
    catalog = {'van': 0, 'walking': 0, 'combo': 0}
    for tour in tours_list:
        route_type = tour.get('routeType') or 'van'
        if route_type in catalog:
            catalog[route_type] += 1
        if route_type == 'walking':
            walking_count += 1
        elif tour.get('generatePage', True) is not False and tour.get('slug') != 'obzornaya-kazan':
            seo_pages += 1

    blocked_set = get_blocked_date_set()
    booked_set = get_booked_dates()

    bookings_trend = []
    for offset in range(13, -1, -1):
        day = today - timedelta(days=offset)
        count = 0
        for booking in bookings:
            submitted = parse_submitted_at(booking.get('submitted_at'))
            if submitted and submitted.date() == day:
                count += 1
        bookings_trend.append({
            'date': day.strftime('%Y-%m-%d'),
            'label': day.strftime('%d.%m'),
            'weekday': ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'][day.weekday()],
            'count': count,
        })

    schedule_trend = []
    for offset in range(14):
        day = today + timedelta(days=offset)
        date_key = day.strftime('%Y-%m-%d')
        day_bookings = [b for b in active_bookings if b.get('date') == date_key]
        schedule_trend.append({
            'date': date_key,
            'label': day.strftime('%d.%m'),
            'weekday': ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'][day.weekday()],
            'count': len(day_bookings),
            'blocked': date_key in blocked_set,
        })

    month_start = today.replace(day=1)
    if today.month == 12:
        next_month = today.replace(year=today.year + 1, month=1, day=1)
    else:
        next_month = today.replace(month=today.month + 1, day=1)
    month_end = next_month - timedelta(days=1)

    bookings_by_date = {}
    for booking in bookings:
        date_key = (booking.get('date') or '').strip()
        if not date_key:
            continue
        status = booking.get('status', 'new')
        if status not in BOOKING_STATUSES:
            status = 'new'
        bookings_by_date.setdefault(date_key, []).append({
            'id': booking.get('id'),
            'status': status,
            'name': (booking.get('name') or '').strip() or '—',
            'tour': (booking.get('tour') or '').strip(),
            'time': (booking.get('booking_time') or '').strip(),
        })

    month_days = []
    cursor = month_start
    while cursor <= month_end:
        date_key = cursor.strftime('%Y-%m-%d')
        day_bookings = bookings_by_date.get(date_key, [])
        day_schedule = analyze_day_schedule(date_key)
        if date_key in blocked_set:
            status = 'blocked'
        elif day_bookings:
            status = 'booked'
        elif cursor < today:
            status = 'past'
        elif cursor == today:
            status = 'today'
        else:
            status = 'free'
        month_days.append({
            'date': date_key,
            'day': cursor.day,
            'status': status,
            'bookings': day_bookings,
            'top': day_schedule.get('top'),
            'bottom': day_schedule.get('bottom'),
            'full': day_schedule.get('full', False),
        })
        cursor += timedelta(days=1)

    months_ru = [
        'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
        'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь',
    ]

    return {
        'stats': {
            'total': len(bookings),
            'active': len(active_bookings),
            'new': by_status.get('new', 0),
            'contacted': by_status.get('contacted', 0),
            'confirmed': by_status.get('confirmed', 0),
            'cancelled': by_status.get('cancelled', 0),
            'todayTours': today_tours,
            'weekTours': week_tours,
            'receivedToday': received_today,
            'receivedWeek': received_week,
            'blockedDays': len(get_blocked_date_set()),
            'bookedDays': len(get_booked_dates()),
            'toursCount': len(tours_list),
            'walkingTours': walking_count,
            'seoPages': seo_pages + 1,
        },
        'byStatus': by_status,
        'popularTours': [{'name': name, 'count': count} for name, count in popular],
        'recentBookings': recent,
        'upcomingTours': upcoming[:10],
        'blocked': blocked,
        'bookingsTrend': bookings_trend,
        'scheduleTrend': schedule_trend,
        'monthDays': month_days,
        'monthStartWeekday': month_start.weekday(),
        'monthLabel': f'{months_ru[month_start.month - 1]} {month_start.year}',
        'catalog': catalog,
        'generatedAt': datetime.now().strftime('%d.%m.%Y %H:%M'),
    }


def create_session_token():
    exp = int(time.time()) + SESSION_MAX_AGE
    nonce = secrets.token_hex(16)
    payload = f'{exp}.{nonce}'
    sig = hmac.new(SESSION_SECRET.encode(), payload.encode(), hashlib.sha256).hexdigest()
    return f'{payload}.{sig}'


def verify_session_token(token):
    try:
        exp_str, nonce, sig = token.rsplit('.', 2)
        payload = f'{exp_str}.{nonce}'
        expected = hmac.new(SESSION_SECRET.encode(), payload.encode(), hashlib.sha256).hexdigest()
        if not hmac.compare_digest(sig, expected):
            return False
        return int(exp_str) > time.time()
    except (ValueError, TypeError):
        return False


class BookingHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        # Python 3.6 SimpleHTTPRequestHandler doesn't support `directory=`.
        # We already `chdir(BASE_DIR)` in `run()`, so relative static paths work.
        super().__init__(*args, **kwargs)

    def _normalize_proxy_path(self):
        """
        Some reverse proxies (notably Apache mod_proxy via RewriteRule [P])
        can send an absolute-form URI in the request line:
          GET http://127.0.0.1:8000/admin/ HTTP/1.1
        `SimpleHTTPRequestHandler` expects origin-form (/admin/). Normalize it.
        """
        try:
            parsed = urllib.parse.urlsplit(self.path)
            if parsed.scheme and parsed.netloc:
                self.path = parsed.path + (('?' + parsed.query) if parsed.query else '')
        except Exception:
            return

    def _rewrite_api_php_path(self, method):
        """Map hosting-style /api.php?action=... to local REST routes (dev server)."""
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path != '/api.php':
            return
        query = urllib.parse.parse_qs(parsed.query)
        action = (query.get('action', [''])[0] or '').strip()
        if not action:
            return

        def qparam(key):
            return (query.get(key, [''])[0] or '').strip()

        if action == 'available-dates' and method == 'GET':
            params = {key: qparam(key) for key in ('year', 'month', 'tour') if qparam(key)}
            self.path = '/api/available-dates' + (('?' + urllib.parse.urlencode(params)) if params else '')
            return
        if action == 'can-book' and method == 'GET':
            params = {key: qparam(key) for key in ('date', 'tour') if qparam(key)}
            self.path = '/api/can-book' + (('?' + urllib.parse.urlencode(params)) if params else '')
            return
        if action == 'tours' and method == 'GET':
            self.path = '/api/tours'
            return
        if action == 'booking' and method == 'POST':
            self.path = '/api/booking'
            return

        admin_routes = {
            'admin-session': ('/admin/api/session', 'GET'),
            'admin-login': ('/admin/api/login', 'POST'),
            'admin-logout': ('/admin/api/logout', 'POST'),
            'admin-forgot-password': ('/admin/api/forgot-password', 'POST'),
            'admin-calendar': ('/admin/api/calendar', 'GET'),
            'admin-dashboard': ('/admin/api/dashboard', 'GET'),
            'admin-regenerate': ('/admin/api/regenerate', 'POST'),
            'admin-blocked-toggle': ('/admin/api/blocked-dates/toggle', 'POST'),
        }
        route = admin_routes.get(action)
        if route and method == route[1]:
            self.path = route[0]
            return

        if action == 'admin-bookings':
            booking_id = qparam('id')
            self.path = f'/admin/api/bookings/{booking_id}' if booking_id else '/admin/api/bookings'
            return
        if action == 'admin-tours':
            slug = qparam('slug')
            self.path = f'/admin/api/tours/{slug}' if slug else '/admin/api/tours'

    def _read_json_body(self):
        length = int(self.headers.get('Content-Length', 0))
        raw = self.rfile.read(length) if length else b'{}'
        try:
            return json.loads(raw.decode('utf-8'))
        except (json.JSONDecodeError, UnicodeDecodeError):
            return None

    def _get_cookie(self, name):
        cookie_header = self.headers.get('Cookie', '')
        for part in cookie_header.split(';'):
            part = part.strip()
            if part.startswith(name + '='):
                return part.split('=', 1)[1]
        return ''

    def _set_session_cookie(self, token):
        self.send_header(
            'Set-Cookie',
            f'{SESSION_COOKIE}={token}; Path=/; HttpOnly; SameSite=Lax; Max-Age={SESSION_MAX_AGE}'
        )

    def _clear_session_cookie(self):
        self.send_header('Set-Cookie', f'{SESSION_COOKIE}=; Path=/; HttpOnly; Max-Age=0')

    def _is_admin(self):
        return verify_session_token(self._get_cookie(SESSION_COOKIE))

    def _send_json(self, data, status=200, extra_headers=None):
        body = json.dumps(data, ensure_ascii=False).encode('utf-8')
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Content-Length', str(len(body)))
        if extra_headers:
            for key, value in extra_headers:
                self.send_header(key, value)
        self.end_headers()
        self.wfile.write(body)

    def _require_admin(self):
        if self._is_admin():
            return True
        self._send_json({'ok': False, 'error': 'Unauthorized'}, 401)
        return False

    def do_GET(self):
        self._normalize_proxy_path()
        self._rewrite_api_php_path('GET')
        path = urllib.parse.urlparse(self.path).path

        if path in ('/tours', '/tours/', '/tours/index.html'):
            self.send_response(301)
            self.send_header('Location', '/#vanTours')
            self.end_headers()
            return

        if path == '/api/can-book':
            query = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
            tour_name = (query.get('tour', [''])[0] or '').strip()
            booking_date = (query.get('date', [''])[0] or '').strip()
            slot_error = validate_booking_slot(booking_date, tour_name)
            self._send_json({
                'ok': True,
                'available': slot_error is None,
                'error': slot_error or '',
                'date': booking_date,
                'tour': tour_name,
            })
            return

        if path == '/api/available-dates':
            query = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
            tour_name = (query.get('tour', [''])[0] or '').strip()
            year_raw = (query.get('year', [''])[0] or '').strip()
            month_raw = (query.get('month', [''])[0] or '').strip()
            schedule = get_booked_slots()
            if tour_name:
                schedule = annotate_schedule_for_tour(schedule, tour_name)

            availability = {}
            if year_raw.isdigit() and month_raw.isdigit():
                year = int(year_raw)
                month = int(month_raw)
                if 1 <= month <= 12:
                    availability = build_month_availability(tour_name, year, month)

            self._send_json({
                'ok': True,
                'booked': schedule,
                'schedule': schedule,
                'availability': availability,
                'tour': tour_name,
                'rules': {
                    'maxShortPerDay': MAX_SHORT_TOURS_PER_DAY,
                    'longTourHours': LONG_TOUR_HOURS,
                    'maxEveningPerDay': 1,
                },
            })
            return

        if path == '/api/tours':
            self._send_json({'ok': True, 'tours': load_tours()})
            return

        if path == '/admin/api/session':
            self._send_json({
                'ok': True,
                'loggedIn': self._is_admin(),
                'adminEnabled': bool(ADMIN_PASSWORD),
                'apiVersion': 2,
            })
            return

        if path.startswith('/admin/api/'):
            self._handle_admin_api('GET')
            return

        return super().do_GET()

    def do_POST(self):
        self._normalize_proxy_path()
        self._rewrite_api_php_path('POST')
        path = urllib.parse.urlparse(self.path).path

        if path == '/api/booking':
            self._handle_public_booking()
            return

        if path.startswith('/admin/api/'):
            self._handle_admin_api('POST')
            return

        self._send_json({'ok': False, 'error': 'Not Found'}, 404)

    def do_PUT(self):
        self._normalize_proxy_path()
        self._rewrite_api_php_path('PUT')
        if urllib.parse.urlparse(self.path).path.startswith('/admin/api/'):
            self._handle_admin_api('PUT')
            return
        self.send_error(405)

    def do_DELETE(self):
        self._normalize_proxy_path()
        self._rewrite_api_php_path('DELETE')
        if urllib.parse.urlparse(self.path).path.startswith('/admin/api/'):
            self._handle_admin_api('DELETE')
            return
        self.send_error(405)

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.end_headers()

    def _handle_public_booking(self):
        data = self._read_json_body()
        if data is None:
            self._send_json({'ok': False, 'error': 'Invalid JSON'}, 400)
            return

        name = data.get('name', '').strip()
        phone = data.get('phone', '').strip()
        booking_date = data.get('date', '').strip()
        booking_time = data.get('time', '').strip()
        telegram = data.get('telegram', '').strip()
        tour = data.get('tour', '').strip()
        guests = data.get('guests', '')
        consent = data.get('consent', False)

        if not name:
            self._send_json({'ok': False, 'error': 'Укажите имя'}, 400)
            return
        if not booking_date:
            self._send_json({'ok': False, 'error': 'Выберите дату'}, 400)
            return
        if not consent:
            self._send_json({'ok': False, 'error': 'Необходимо согласие на обработку данных'}, 400)
            return
        slot_error = validate_booking_slot(booking_date, tour)
        if slot_error:
            self._send_json({'ok': False, 'error': slot_error}, 409)
            return

        now = datetime.now().strftime('%d.%m.%Y %H:%M')
        entry = normalize_booking({
            'id': str(uuid.uuid4()),
            'submitted_at': now,
            'name': name,
            'phone': phone,
            'date': booking_date,
            'booking_time': booking_time,
            'telegram': telegram,
            'tour': tour,
            'guests': guests,
            'consent': consent,
            'status': 'new',
            'adminNote': '',
            'source': 'site',
        })

        save_booking(entry)
        self._save_log(entry)
        self._send_json({'ok': True, 'message': 'Заявка отправлена! Мы свяжемся с вами в ближайшее время.'})
        threading.Thread(target=dispatch_booking_notifications, args=(entry,), daemon=True).start()

    def _handle_admin_api(self, method):
        global ADMIN_PASSWORD
        path = urllib.parse.urlparse(self.path).path
        parts = [p for p in path.split('/') if p]

        if path == '/admin/api/forgot-password' and method == 'POST':
            data = self._read_json_body() or {}
            email = (data.get('email') or '').strip().lower()
            allowed = {ADMIN_EMAIL.lower(), SMTP_LOGIN.lower()}
            generic_ok = {
                'ok': True,
                'message': 'Если адрес верный, новый пароль отправлен на почту.',
            }
            if email not in allowed:
                self._send_json(generic_ok)
                return
            client_ip = self.client_address[0] if self.client_address else 'unknown'
            if not rate_limit_ok(RATE_LIMIT_FILE, f'forgot:{client_ip}'):
                self._send_json({'ok': False, 'error': 'Слишком много попыток. Попробуйте через час.'}, 429)
                return
            if not ADMIN_PASSWORD:
                self._send_json({'ok': False, 'error': 'ADMIN_PASSWORD не задан в .env'}, 503)
                return
            if not all([SMTP_LOGIN, SMTP_PASSWORD]):
                self._send_json({'ok': False, 'error': 'SMTP не настроен в .env'}, 503)
                return
            new_password = generate_password()
            if not set_admin_password(BASE_DIR / '.env', new_password):
                self._send_json({'ok': False, 'error': 'Не удалось обновить пароль'}, 500)
                return
            ADMIN_PASSWORD = new_password
            try:
                send_password_reset_email(new_password)
            except Exception:
                self._send_json({'ok': False, 'error': 'Не удалось отправить письмо. Проверьте SMTP в .env'}, 502)
                return
            self._send_json({'ok': True, 'message': f'Новый пароль отправлен на {ADMIN_EMAIL}'})
            return

        if path == '/admin/api/login' and method == 'POST':
            data = self._read_json_body() or {}
            password = data.get('password', '')
            if not ADMIN_PASSWORD:
                self._send_json({'ok': False, 'error': 'ADMIN_PASSWORD не задан в .env'}, 503)
                return
            if password != ADMIN_PASSWORD:
                self._send_json({'ok': False, 'error': 'Неверный пароль'}, 401)
                return
            token = create_session_token()
            self._send_json({'ok': True}, extra_headers=[('Set-Cookie', f'{SESSION_COOKIE}={token}; Path=/; HttpOnly; SameSite=Lax; Max-Age={SESSION_MAX_AGE}')])
            return

        if path == '/admin/api/logout' and method == 'POST':
            self._send_json({'ok': True}, extra_headers=[('Set-Cookie', f'{SESSION_COOKIE}=; Path=/; HttpOnly; Max-Age=0')])
            return

        if not self._require_admin():
            return

        if path == '/admin/api/dashboard' and method == 'GET':
            payload = compute_dashboard_stats()
            payload['ok'] = True
            self._send_json(payload)
            return

        if path == '/admin/api/bookings' and method == 'GET':
            bookings = sorted(load_bookings(), key=lambda b: (b.get('date', ''), b.get('submitted_at', '')), reverse=True)
            self._send_json({'ok': True, 'bookings': bookings})
            return

        if path == '/admin/api/calendar' and method == 'GET':
            schedule = get_calendar_slots_map()
            self._send_json({
                'ok': True,
                'booked': sorted([d for d, state in schedule.items() if state.get('full')]),
                'schedule': schedule,
                'blocked': load_blocked_dates(),
                'bookings': load_bookings(),
            })
            return

        if path == '/admin/api/blocked-dates' and method == 'GET':
            self._send_json({'ok': True, 'blocked': load_blocked_dates()})
            return

        if path == '/admin/api/blocked-dates/toggle' and method == 'POST':
            data = self._read_json_body() or {}
            date_str = (data.get('date') or '').strip()
            note = (data.get('note') or 'Выходной').strip()
            if not date_str:
                self._send_json({'ok': False, 'error': 'Укажите дату'}, 400)
                return
            blocked = load_blocked_dates()
            by_date = {item.get('date'): item for item in blocked if isinstance(item, dict) and item.get('date')}
            if date_str in by_date:
                del by_date[date_str]
                active = False
            else:
                by_date[date_str] = {'date': date_str, 'note': note}
                active = True
            save_blocked_dates(sorted(by_date.values(), key=lambda x: x['date']))
            self._send_json({'ok': True, 'active': active, 'blocked': list(by_date.values())})
            return

        if path == '/admin/api/tours' and method == 'GET':
            self._send_json({'ok': True, 'tours': load_tours()})
            return

        if path == '/admin/api/tours' and method == 'POST':
            data = self._read_json_body() or {}
            tour_name = (data.get('tourName') or '').strip()
            if not tour_name:
                self._send_json({'ok': False, 'error': 'Укажите название карточки'}, 400)
                return
            tours = load_tours()
            base_slug = slugify((data.get('slug') or '').strip() or tour_name)
            if not base_slug:
                self._send_json({'ok': False, 'error': 'Не удалось сформировать адрес (slug)'}, 400)
                return
            slug = unique_tour_slug(base_slug, tours)
            tour = make_tour_card(slug, data)
            tours.append(tour)
            save_tours(tours)
            self._send_json({'ok': True, 'tour': tour})
            return

        if len(parts) == 4 and parts[0] == 'admin' and parts[1] == 'api' and parts[2] == 'tours' and method == 'DELETE':
            slug = urllib.parse.unquote(parts[3])
            if slug in HAND_MAINTAINED_SLUGS:
                self._send_json({'ok': False, 'error': 'Эту карточку нельзя удалить — страница ведётся вручную'}, 403)
                return
            tours = load_tours()
            new_tours = [tour for tour in tours if tour.get('slug') != slug]
            if len(new_tours) == len(tours):
                self._send_json({'ok': False, 'error': 'Карточка не найдена'}, 404)
                return
            save_tours(new_tours)
            page_dir = BASE_DIR / slug
            if page_dir.is_dir():
                shutil.rmtree(page_dir)
            self._send_json({'ok': True})
            return

        if len(parts) == 4 and parts[0] == 'admin' and parts[1] == 'api' and parts[2] == 'tours' and method == 'PUT':
            slug = urllib.parse.unquote(parts[3])
            data = self._read_json_body()
            if data is None:
                self._send_json({'ok': False, 'error': 'Invalid JSON'}, 400)
                return
            tours = load_tours()
            updated = False
            for i, tour in enumerate(tours):
                if tour.get('slug') == slug:
                    tours[i] = data
                    updated = True
                    break
            if not updated:
                self._send_json({'ok': False, 'error': 'Маршрут не найден'}, 404)
                return
            save_tours(tours)
            self._send_json({'ok': True, 'tour': data})
            return

        if path == '/admin/api/regenerate' and method == 'POST':
            script = BASE_DIR / 'tools' / 'generate-seo-pages.mjs'
            if not script.exists():
                self._send_json({'ok': False, 'error': 'generate-seo-pages.mjs не найден'}, 500)
                return
            try:
                result = subprocess.run(
                    ['node', str(script)],
                    cwd=str(BASE_DIR),
                    capture_output=True,
                    text=True,
                    timeout=120,
                    check=True,
                )
                self._send_json({'ok': True, 'message': 'Страницы обновлены', 'output': result.stdout.strip()})
            except subprocess.CalledProcessError as err:
                self._send_json({'ok': False, 'error': err.stderr or err.stdout or 'Ошибка генерации'}, 500)
            except Exception as err:
                self._send_json({'ok': False, 'error': str(err)}, 500)
            return

        if path == '/admin/api/bookings' and method == 'POST':
            data = self._read_json_body() or {}
            name = (data.get('name') or '').strip()
            phone = (data.get('phone') or '').strip()
            booking_date = (data.get('date') or '').strip()
            if not name:
                self._send_json({'ok': False, 'error': 'Укажите имя'}, 400)
                return
            if not booking_date:
                self._send_json({'ok': False, 'error': 'Укажите дату'}, 400)
                return
            force = bool(data.get('force'))
            tour_name = (data.get('tour') or '').strip()
            slot_error = validate_booking_slot(booking_date, tour_name, force=force)
            if slot_error:
                self._send_json({'ok': False, 'error': slot_error}, 409)
                return
            status = (data.get('status') or 'confirmed').strip()
            if status not in BOOKING_STATUSES:
                status = 'confirmed'
            now = datetime.now().strftime('%d.%m.%Y %H:%M')
            entry = normalize_booking({
                'id': str(uuid.uuid4()),
                'submitted_at': now,
                'name': name,
                'phone': phone,
                'date': booking_date,
                'booking_time': (data.get('booking_time') or data.get('time') or '').strip(),
                'telegram': (data.get('telegram') or '').strip(),
                'tour': (data.get('tour') or '').strip(),
                'guests': data.get('guests', ''),
                'consent': True,
                'status': status,
                'adminNote': (data.get('adminNote') or '').strip(),
                'source': 'admin',
            })
            save_booking(entry)
            self._send_json({'ok': True, 'booking': entry})
            return

        if len(parts) == 4 and parts[0] == 'admin' and parts[1] == 'api' and parts[2] == 'bookings' and method == 'PUT':
            booking_id = urllib.parse.unquote(parts[3])
            data = self._read_json_body()
            if data is None:
                self._send_json({'ok': False, 'error': 'Invalid JSON'}, 400)
                return
            bookings = load_bookings()
            updated = None
            for i, booking in enumerate(bookings):
                if booking.get('id') != booking_id:
                    continue
                merged = dict(booking)
                for key in ('name', 'phone', 'telegram', 'tour', 'date', 'booking_time', 'guests', 'adminNote'):
                    if key in data:
                        merged[key] = data.get(key, '')
                if 'time' in data and 'booking_time' not in data:
                    merged['booking_time'] = data.get('time', '')
                if 'status' in data:
                    status = str(data.get('status', '')).strip()
                    if status in BOOKING_STATUSES:
                        merged['status'] = status
                slot_error = validate_booking_slot(
                    merged.get('date', ''),
                    merged.get('tour', ''),
                    exclude_id=booking_id,
                )
                if slot_error:
                    self._send_json({'ok': False, 'error': slot_error}, 409)
                    return
                bookings[i] = normalize_booking(merged)
                updated = bookings[i]
                break
            if not updated:
                self._send_json({'ok': False, 'error': 'Заявка не найдена'}, 404)
                return
            save_bookings(bookings)
            self._send_json({'ok': True, 'booking': updated})
            return

        if len(parts) == 4 and parts[0] == 'admin' and parts[1] == 'api' and parts[2] == 'bookings' and method == 'DELETE':
            booking_id = urllib.parse.unquote(parts[3])
            bookings = load_bookings()
            new_bookings = [b for b in bookings if b.get('id') != booking_id]
            if len(new_bookings) == len(bookings):
                self._send_json({'ok': False, 'error': 'Заявка не найдена'}, 404)
                return
            save_bookings(new_bookings)
            self._send_json({'ok': True})
            return

        self._send_json({'ok': False, 'error': 'Not Found'}, 404)

    def _save_log(self, data):
        try:
            with open(LOG_FILE, 'a', encoding='utf-8') as f:
                f.write(json.dumps(data, ensure_ascii=False) + '\n')
            print(f'✓ Заявка сохранена: {data["name"]}')
        except Exception as e:
            print(f'Log save error: {e}')

def run():
    os.chdir(BASE_DIR)
    try:
        server = http.server.HTTPServer((HOST, PORT), BookingHandler)
    except OSError as err:
        if err.errno in (48, 98):  # macOS / Linux: Address already in use
            print(f'❌ Порт {PORT} уже занят — сервер, возможно, уже запущен.')
            print(f'   Откройте: http://localhost:{PORT}/')
            print(f'   Обзорная: http://localhost:{PORT}/obzornaya-kazan/')
            print(f'   Остановить старый процесс: lsof -ti:{PORT} | xargs kill')
            print(f'   Или другой порт: PORT=8001 python3 server.py')
            raise SystemExit(1) from err
        raise
    print(f'🌐 Сервер запущен: http://localhost:{PORT}')
    print(f'🛠  Админка: http://localhost:{PORT}/admin/')
    print(f'📧 Email: {EMAIL_TO}')
    print(f'📝 Лог: bookings.log + bookings.json')
    print(f'🛑 Остановить: Ctrl+C')
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print('\n👋 Сервер остановлен')
        server.server_close()


if __name__ == '__main__':
    run()
