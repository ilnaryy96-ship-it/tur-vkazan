const messengerUrls = {
   telegram: 'https://t.me/ilnarhh',
   max: 'https://max.ru/u/f9LHodD0cOKJokuphL6-wttt-3MMWtmwtz7QzxmG40DavcEPDlAozcb2nC4'
 };

 function formatBookingDate(dateStr){
   if(!dateStr) return '';
   const parts = dateStr.split('-');
   if(parts.length !== 3) return dateStr;
   const months = ['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
   const day = parseInt(parts[2], 10);
   const month = months[parseInt(parts[1], 10) - 1] || parts[1];
   return day + ' ' + month;
 }

 function getBookingText(){
   const tour = document.getElementById('tourSelect')?.value || '';
   const name = document.getElementById('nameInput')?.value || 'не указано';
   const selectedDate = document.getElementById('selectedDate')?.value || '';
   const guestsInput = document.getElementById('guestCount');
   const guests = guestsInput?.value ? guestsInput.value + ' гост(ей)' : '';
   const date = formatBookingDate(selectedDate) || 'не указано';
   return 'Здравствуйте!\n' +
     'Помогите подобрать маршрут по Казани.\n\n' +
     'Имя: ' + name + '\n' +
     'Когда будем в Казани: ' + date +
     (guests ? '\nГостей: ' + guests : '') +
     (tour ? '\nИнтересует маршрут: ' + tour : '');
 }

 function getRouteMessage(routeName){
   const title = routeName || 'маршрут';
   const selectedDate = document.getElementById('selectedDate')?.value || '';
   const dateText = formatBookingDate(selectedDate);
   return 'Здравствуйте!\n' +
     'Интересует маршрут «' + title + '».\n' +
     (dateText ? 'Будем в Казани ' + dateText + '.\n' : '') +
     'Хотим уточнить детали и удобное время.';
 }

 function openMessengerWithText(type, text){
   const message = text || getBookingText();
   try{
     navigator.clipboard?.writeText(message);
   }catch(e){}
   const encoded = encodeURIComponent(message);
   const baseUrl = messengerUrls[type] || messengerUrls.max;
   const url = type === 'telegram' ? `${baseUrl}?text=${encoded}` : baseUrl;
   window.open(url, '_blank', 'noopener');
 }

 document.getElementById('bookingConsent')?.addEventListener('change', function() {
   const note = document.getElementById('bookingNote');
   if (note) {
     note.textContent = '';
     note.classList.remove('is-error', 'is-success');
     note.hidden = true;
   }
   document.getElementById('bookingConsentLabel')?.classList.remove('is-alert');
 });

 function goBooking(name){
   const selectedTour = document.getElementById('tourSelect');
   if(selectedTour && name){
     if(selectedTour.tagName === 'SELECT'){
       const option = Array.from(selectedTour.options).find(opt => opt.value === name);
       if(option) selectedTour.value = name;
     } else {
       selectedTour.value = name;
     }
   }
   document.getElementById('bookingSection')?.scrollIntoView({behavior:'smooth', block:'start'});
 }
 window.goBooking = goBooking;

 function scrollToMap(){
   openTourDetails('Обзорная Казань');
 }

const tourPageUrls = {
  'Обзорная Казань':'obzornaya-kazan/',
  'Вечерняя Казань':'vechernyaya-kazan/',
  'Голубые озёра':'golubye-ozera/',
  'Раифский монастырь':'raifa/',
  'Вселенский храм':'hram-vseh-religiy/',
  'Остров-град Свияжск':'sviyazhsk/',
  'Большой тур по Казани':'big-tour-kazan/',
  'Казань и Храм всех религий':'kazan-hram-vseh-religiy/',
  'Казань, храм и Голубые озёра':'kazan-hram-golubye-ozera/',
  'Город и Голубые озёра':'kazan-golubye-ozera/',
  'Большой тур по Татарстану':'big-tour-tatarstan/',
  'Казанский университет — более 200 лет истории':'kazanskiy-universitet/',
  'Жемчужины Гостиного двора':'zhemchuzhiny-gostinogo-dvora/',
  'Жемчужины Казани':'zhemchuzhiny-kazani/',
  'Казань на стыке двух цивилизаций':'kazan-dve-tsivilizacii/',
  'Казань — город Зилантовых легенд':'kazan-zilanty/',
  'Улица Баумана и посадские чудеса':'baumana-posad/',
};

function getTourPageUrl(tourName){
  return tourPageUrls[tourName] || '';
}

function normalizeTourPageUrl(url){
  if(!url) return '';
  const cleanUrl = String(url).replace(/^\/+/, '');
  if(window.location.protocol === 'file:'){
    if(/\/$/.test(cleanUrl)) return cleanUrl + 'index.html';
    if(/\.html(?:#.*)?$/.test(cleanUrl)) return cleanUrl;
    return cleanUrl + '/index.html';
  }
  return '/' + cleanUrl.replace(/\/$/, '');
}

function openTourPage(tourName){
  const url = normalizeTourPageUrl(getTourPageUrl(tourName));
  if(!url) return false;
  window.location.href = url;
  return true;
}

(function(){
  const details = {
    'Обзорная Казань': {
      kicker:'Экскурсия на минивэне',
      title:'Обзорная Казань',
      meta:['2,5 ч','минивэн','10 000 ₽','фото-остановки'],
      text:'Главная экскурсия с гидом для первого знакомства с Казанью. Едем по ключевым местам города на минивэне, слушаем живые истории и делаем остановки для фото.',
      points:['Кремль','Дворец земледельцев','Чаша','Спортивные объекты','Кукольный театр Экият','Татарская деревня','Театр Камала','Старо-Татарская слобода','Озеро Кабан','Казанский университет','Площадь Свободы','Новая набережная','Библиотека'],
      includes:['минивэн до 5 гостей','остановки для фото'],
      importantText:'Цена указана за маршрут для вашей компании. Точка встречи — «У кремля» у Казанского Кремля (Яндекс.Карты: yandex.ru/maps/-/CPTFRDZ4). При необходимости заберём из удобной точки в центре. Дополнительные расходы, если они есть, уточняем заранее.',
      hasMap:true,
      mapSrc:'https://yandex.ru/map-widget/v1/?um=constructor%3A52bb0f2fdee8d7a5e290b08df38622c001e879c554814b0fa8315131017c31a1&source=constructor'
    },
    'Вечерняя Казань': {
      kicker:'Экскурсия на минивэне',
      title:'Вечерняя Казань',
      meta:['2 ч','вечер','10 000 ₽','фото-точки'],
      text:'Маршрут для красивого вечера: подсветка города, спокойный темп, виды и места, где приятно сделать фотографии.',
      points:['Кремль','Чаша','Спортивные объекты','Кукольный театр Экият','Корстон','Театр Камала','Старо-Татарская слобода','Озеро Кабан','Казанский университет','Площадь Свободы','Новая набережная','Мост Миллениум','Библиотека','Дворец земледельцев'],
      includes:['живой гид','минивэн','вечерний маршрут','остановки для фото'],
      hasMap:true,
      mapSrc:'https://yandex.ru/map-widget/v1/?um=constructor%3A52bb0f2fdee8d7a5e290b08df38622c001e879c554814b0fa8315131017c31a1&source=constructor'
    },
    'Голубые озёра': {
      kicker:'Загородный маршрут',
      title:'Голубые озёра',
      meta:['3 ч','природа','10 000 ₽','минивэн'],
      text:'Выездной маршрут к природным местам рядом с Казанью. Подходит, если хочется сменить городскую прогулку на природу.',
      points:['Голубые озёра','лесная зона','прогулка','фото'],
      includes:['минивэн','свободное время','без спешки'],
      hasMap:false
    },
    'Раифский монастырь': {
      kicker:'Загородный маршрут',
      title:'Раифский монастырь',
      meta:['3,5 ч','Раифа','10 000 ₽','минивэн'],
      text:'Спокойная загородная поездка к Раифскому монастырю, озеру и красивой территории для прогулки.',
      points:['Раифа','монастырь','озеро','источник'],
      includes:['минивэн','загородный маршрут','свободное время'],
      hasMap:true,
      mapSrc:'https://yandex.ru/map-widget/v1/?um=constructor%3Afb1e6f7a81d127b0284be68560d0ad2474ac5cd4c8e14bb986bd4d0a10313614&source=constructor'
    },
    'Остров-град Свияжск': {
      kicker:'Загородный маршрут',
      title:'Остров-град Свияжск',
      meta:['5 ч','остров-град','18 000 ₽','минивэн'],
      text:'Загородный маршрут к острову-граду Свияжску: история, архитектура и прогулка по атмосферной территории.',
      points:['Свияжск','остров-град','история','виды'],
      includes:['минивэн','маршрут на полдня','свободное время'],
      hasMap:false
    },
    'Древний Болгар': {
      kicker:'Дальний маршрут',
      title:'Древний Болгар',
      meta:['7 часов','ЮНЕСКО','15 000 ₽','минивэн'],
      text:'Дальний маршрут для тех, кто интересуется историей Татарстана и хочет увидеть знаковые места за пределами Казани.',
      points:['Болгар','Белая мечеть','городище','ЮНЕСКО'],
      includes:['минивэн','дальний маршрут','целый день'],
      hasMap:false
    },
    'Билярск': {
      kicker:'Дальний маршрут',
      title:'Билярск',
      meta:['7 часов','древний город','15 000 ₽','минивэн'],
      text:'Маршрут к древнему Билярску для тех, кто хочет глубже познакомиться с историей края.',
      points:['Билярск','городище','история','природа'],
      includes:['минивэн','дальний маршрут','целый день'],
      hasMap:false
    },
    'Большой тур по Казани': {
      kicker:'Комбо-маршрут по Казани',
      title:'Большой тур по Казани',
      meta:['3,5 ч','до 5 гостей','14 000 ₽','пешком + минивэн'],
      featuredLabel:'День 1 · лучший старт',
      featuredCallout:'Кремль пешком + обзорная Казань на минивэне — готовый маршрут для первого дня без лишней логистики.',
      featuredDeal:'Выгоднее, чем собирать пешую экскурсию и обзорный маршрут отдельно: экономия 3 500 ₽.',
      actionNote:'Если вы в Казани впервые, это самый спокойный способ увидеть главное за один день. Напишите даты — подскажем удобное время старта у Кремля.',
      text:'Маршрут соединяет пешую прогулку по Казанскому кремлю и обзорную Казань на минивэне. Сначала Кремль, Кул-Шариф и Благовещенский собор, затем ключевые локации города с живыми историями и фото-остановками. Подходит для первого дня, когда хочется увидеть главное без спешки.',
      points:['Кремль','Кул-Шариф','Благовещенский собор','Дворец земледельцев','Чаша','Спортивные объекты','Кукольный театр Экият','Татарская деревня','Театр Камала','Старо-Татарская слобода','Озеро Кабан','Казанский университет','Площадь Свободы','Новая набережная','Библиотека'],
      includes:['живой гид','пешая часть по Кремлю','минивэн до 5 гостей','остановки для фото'],
      hasMap:true,
      mapSrc:'https://yandex.ru/map-widget/v1/?um=constructor%3A52bb0f2fdee8d7a5e290b08df38622c001e879c554814b0fa8315131017c31a1&source=constructor',
      importantText:'Цена указана за маршрут для вашей компании. Сначала идёт пешая часть по Казанскому кремлю, поэтому маршрут начинается у Кремля. После прогулки продолжаем экскурсию на минивэне по городу. Дополнительные расходы, если они есть, уточняем заранее.'
    },
    'Большой тур по Татарстану': {
      kicker:'Выгодный маршрут на минивэне',
      title:'Большой тур по Татарстану',
      meta:['10 часов','до 5 гостей','25 000 ₽','минивэн'],
      featuredLabel:'День 2 · максимум за день',
      featuredCallout:'Один насыщенный выездной день по Татарстану: Храм всех религий, Раифа и Свияжск. Бонусом — Иннополис и смотровая на Свияжских холмах.',
      featuredDeal:'Выгодный маршрут на минивэне: 25 000 ₽ вместо 52 000 ₽, если собирать похожие выездные поездки отдельно.',
      actionNote:'Хороший выбор, если хочется увидеть больше Татарстана без самостоятельной логистики. Напишите даты — проверим темп и подскажем лучший старт.',
      text:'Насыщенный выездной маршрут на целый день без городской обзорной части: Храм всех религий, Раифа и остров-град Свияжск. Бонусом заедем в Иннополис и на смотровую площадку на Свияжских холмах, где Волга и Свияжск видны как на ладони.',
      points:['Храм всех религий','архитектурный комплекс','Раифа','монастырь','озеро','источник','Иннополис','Свияжск','остров-град','Смотровая на Свияжских холмах'],
      includes:['минивэн до 5 гостей','гибкий темп','остановки для фото'],
      hasMap:true,
      mapSrc:'https://yandex.ru/map-widget/v1/?um=constructor%3A027dfa1e6c0a20683bcb7da1896c02ff302a0e04ed86845efe257aef456e9ed0&source=constructor'
    },
    'Казань и Храм всех религий': {
      kicker:'Выгодный маршрут на минивэне',
      title:'Казань и Храм всех религий',
      meta:['4 ч','до 5 гостей','15 000 ₽','минивэн'],
      text:'Короткий комбинированный маршрут для первого знакомства: обзорные точки Казани и поездка к Вселенскому храму, одному из самых необычных архитектурных мест рядом с городом.',
      points:['Казань','исторический центр','видовые точки','Храм всех религий'],
      includes:['минивэн до 5 гостей','остановки для фото','удобный темп'],
      hasMap:true,
      mapSrc:'https://yandex.ru/map-widget/v1/?um=constructor%3A653c29570889a4f4b6d1f0cbe072e55477fe86cd38a65239660dea6f64c8fb00&source=constructor'
    },
    'Казань, храм и Голубые озёра': {
      kicker:'Выгодный маршрут на минивэне',
      title:'Казань, храм и Голубые озёра',
      meta:['6 часов','до 5 гостей','20 000 ₽','минивэн'],
      text:'Маршрут соединяет город, яркую архитектуру Вселенского храма и природную паузу у Голубых озёр. Хороший вариант, если хочется и красивых видов, и спокойного выезда за город.',
      points:['Казань','Храм всех религий','Голубые озёра','фото-точки'],
      includes:['минивэн до 5 гостей','остановки для фото','гибкий маршрут'],
      hasMap:true,
      mapSrc:'https://yandex.ru/map-widget/v1/?um=constructor%3A310e67c6eb87ac72591b3341f8f7df75810c85aebad8dcffd14885e8256057a3&source=constructor'
    },
    'Город и Голубые озёра': {
      kicker:'Выгодный маршрут на минивэне',
      title:'Город и Голубые озёра',
      meta:['5 ч','до 5 гостей','15 000 ₽','минивэн'],
      text:'Лёгкий комбо-маршрут: сначала знакомство с городскими локациями Казани, затем выезд к Голубым озёрам для прогулки, отдыха и фотографий.',
      points:['Казань','обзорные точки','Голубые озёра','природная зона'],
      includes:['минивэн до 5 гостей','спокойный темп','остановки для фото','подбор времени'],
      hasMap:true,
      mapSrc:'https://yandex.ru/map-widget/v1/?um=constructor%3Ad922fd0611488d1fa372877ddd0d0a30c93572ecc5554cbd42a3a58f58670bcd&source=constructor'
    },
    'Кремль + Петербургская': {
      kicker:'Пешая экскурсия с живым гидом',
      title:'Кремль + Петербургская',
      meta:['1,5 часа','пешком','2 000 ₽','до 7 гостей'],
      text:'Пешая экскурсия с живым гидом по главным точкам центра. Удобно, если хочется не просто увидеть, а понять город.',
      points:['Кремль','Кул-Шариф','Сююмбике','Петербургская'],
      includes:['живой гид','пешком','вопросы гиду','центр города'],
      hasMap:false
    },
    'Татарская Казань': {
      kicker:'Пешая экскурсия с живым гидом',
      title:'Татарская Казань',
      meta:['2 часа','пешком','2 500 ₽','до 7 гостей'],
      text:'Атмосферная пешая прогулка с живым гидом по Старо-Татарской слободе и местам, где чувствуется татарская Казань.',
      points:['Слобода','Кабан','Марджани','Туган Авылым'],
      includes:['живой гид','пешком','истории','атмосфера'],
      hasMap:false
    },
    'Ночная Казань': {
      kicker:'Пешая экскурсия с живым гидом',
      title:'Ночная Казань',
      meta:['2 часа','пешком','3 000 ₽','до 7 гостей'],
      text:'Пешая вечерняя прогулка с гидом для тех, кто хочет увидеть город в огнях и почувствовать вечернюю атмосферу.',
      points:['Кремль','набережная','Чаша','огни города'],
      includes:['живой гид','вечер','фото-точки','пешком'],
      hasMap:false
    },
    'Казанский университет — более 200 лет истории': {
      kicker:'Пешая экскурсия с живым гидом',
      title:'Казанский университет — более 200 лет истории',
      meta:['1,5 часа','пешком','7 000 ₽','до 7 гостей'],
      text:'Прогулка по университетскому городку Казанского федерального университета: история старейшего учебного заведения города, знаменитые выпускники и места, где формировалась научная Казань.',
      points:['Казанский университет','основной корпус','Сковородка','первые научные корпуса','астрономическая обсерватория'],
      includes:['живой гид','пеший маршрут','истории о выпускниках','удобный темп'],
      hasMap:false
    },
    'Жемчужины Гостиного двора': {
      kicker:'Пешая экскурсия с живым гидом',
      title:'Жемчужины Гостиного двора',
      meta:['2 часа','пешком','7 500 ₽','до 7 гостей'],
      text:'Маршрут вокруг одного из старейших архитектурных комплексов Казани. Вы увидите Гостиный двор, старые улицы центра, музейную экспозицию и узнаете, как это место связано с духовной, культурной и экономической жизнью города.',
      points:['площадь Первого мая','улица Кремлёвская','Гостиный двор','музей','Иоанно-Предтеченский монастырь'],
      includes:['живой гид','входные билеты в музей','пешая прогулка','исторические сюжеты'],
      hasMap:false
    },
    'Жемчужины Казани': {
      kicker:'Пешая экскурсия с живым гидом',
      title:'Жемчужины Казани',
      meta:['2 часа','пешком','7 500 ₽','до 7 гостей'],
      text:'Историческая прогулка от улицы Карла Маркса к Стрелецкой слободе: Казанская икона Божьей Матери, Богородицкий монастырь, Федосеевская улица и Кремлёвская набережная.',
      points:['Большая Красная','Богородицкий монастырь','Федосеевская улица','Кремлёвская набережная','музей Казанской иконы'],
      includes:['живой гид','пеший маршрут','история Казани','гибкий темп'],
      hasMap:false
    },
    'Казань на стыке двух цивилизаций': {
      kicker:'Пешая экскурсия с живым гидом',
      title:'Казань на стыке двух цивилизаций',
      meta:['2 часа','пешком','7 500 ₽','до 7 гостей'],
      text:'Маршрут о городе, где татарская и русская культуры живут рядом. Пройдёте по историческому центру, увидите Кремль, мечеть Кул-Шариф и места, в которых особенно хорошо читается характер Казани.',
      points:['Казанский кремль','Кул-Шариф','Благовещенский собор','центр города','видовые точки'],
      includes:['живой гид','пеший маршрут','истории о двух культурах','удобный темп'],
      hasMap:false
    },
    'Казань — город Зилантовых легенд': {
      kicker:'Пешеходный маршрут с гидом',
      title:'Казань — город Зилантовых легенд',
      meta:['2 часа','пешком','7 500 ₽','до 7 гостей'],
      text:'Лёгкая прогулка по легендам Казани: Зилант, городские символы, старые улицы и истории, которые помогают увидеть знакомые места с другой стороны.',
      points:['исторический центр','символы Казани','легенды о Зиланте','старые улицы'],
      includes:['живой гид','городские легенды','пешие участки','маршрут по договорённости'],
      hasMap:false
    },
    'Улица Баумана и посадские чудеса': {
      kicker:'Пешая экскурсия с живым гидом',
      title:'Улица Баумана и посадские чудеса',
      meta:['2 часа','пешком','7 500 ₽','до 7 гостей'],
      text:'Прогулка по улице Баумана и посадской Казани с гидом: городские легенды, купеческие дома, старые дворы и детали, которые раскрывают характер старого города.',
      points:['улица Баумана','посадская Казань','старые дворы','колокольня Богоявленского собора','городские памятники'],
      includes:['живой гид','пеший маршрут','истории старого города','удобный темп'],
      hasMap:false
    },
    'Вселенский храм': {
      kicker:'Экскурсия на минивэне',
      title:'Вселенский храм',
      meta:['3,5 часа','минивэн','8 000 ₽','Вселенский храм'],
      text:'Поездка к одному из самых необычных мест рядом с Казанью. Увидите яркую архитектуру Вселенского храма и узнаете идею комплекса, где встречаются символы разных религий.',
      points:['Вселенский храм','архитектурный комплекс','фото-точки'],
      includes:['маршрут на минивэне','живой гид','остановки для фото','спокойный темп'],
      hasMap:false
    },
    'Первый день в Казани': {
      kicker:'Готовый сценарий дня',
      title:'Первый день в Казани',
      meta:['4–5 часов','2 формата','6 900 ₽'],
      text:'Готовый сценарий для первого знакомства с городом: сначала обзорная экскурсия на минивэне с гидом, потом пешая прогулка с живым гидом.',
      points:['Обзорная Казань','Татарская Казань','центр города','атмосферные места'],
      includes:['минивэн с гидом','пешая прогулка','живой гид','подбор времени'],
      hasMap:false
    },
    'Вечерняя атмосфера': {
      kicker:'Готовый сценарий вечера',
      title:'Вечерняя атмосфера',
      meta:['2–3 часа','вечер','6 000 ₽'],
      text:'Сценарий для красивого вечера в Казани: подсветка, виды, спокойный темп и места для фотографий.',
      points:['вечерний центр','огни города','видовые точки','фото'],
      includes:['минивэн','вечерний маршрут','живой гид','остановки'],
      hasMap:false
    },
    'История и архитектура Татарстана': {
      kicker:'Загородный сценарий дня',
      title:'История и архитектура Татарстана',
      meta:['7–8 часов','за город','20 000 ₽'],
      text:'Сценарий для тех, кто уже видел центр Казани и хочет съездить за город: Храм всех религий, Раифа и Свияжск.',
      points:['Храм всех религий','Раифа','Свияжск','загородный день'],
      includes:['минивэн','несколько локаций','гибкий темп'],
      hasMap:false
    }
  };

  const modalImages = {
    'Обзорная Казань':'images/kzn gozera.webp',
    'Вечерняя Казань':'images/vecherkazan.webp',
    'Голубые озёра':'images/gozera.webp',
    'Раифский монастырь':'images/raifa.webp',
    'Остров-град Свияжск':'images/svialzhsk.webp',
    'Древний Болгар':'images/svialzhsk.webp',
    'Билярск':'images/svialzhsk.webp',
    'Большой тур по Казани':'images/kreml.webp',
    'Большой тур по Татарстану':'images/big tour.webp',
    'Казань и Храм всех религий':'images/hram.webp',
    'Казань, храм и Голубые озёра':'images/gozera.webp',
    'Город и Голубые озёра':'images/kazan.webp',
    'Кремль + Петербургская':'images/kazan.webp',
    'Татарская Казань':'images/kazan.webp',
    'Ночная Казань':'images/vecherkazan.webp',
    'Казанский университет — более 200 лет истории':'images/univer.webp',
    'Жемчужины Гостиного двора':'images/gostdvor.webp',
    'Жемчужины Казани':'images/zhemchKazany.webp',
    'Казань на стыке двух цивилизаций':'images/kazan.webp',
    'Казань — город Зилантовых легенд':'images/gorod_zilantovyh.webp',
    'Улица Баумана и посадские чудеса':'images/baumana.webp',
    'Вселенский храм':'images/hram.webp',
    'Первый день в Казани':'images/kazan.webp',
    'Вечерняя атмосфера':'images/vecherkazan.webp',
    'История и архитектура Татарстана':'images/svialzhsk.webp'
  };
  const mapSrc = 'https://yandex.ru/map-widget/v1/?um=constructor%3A653c29570889a4f4b6d1f0cbe072e55477fe86cd38a65239660dea6f64c8fb00&source=constructor';
  const modalGuidePhoto = 'images/ava.webp';
  const modalVanPhoto = 'images/minivan.webp';
  const salonVideoSrc = 'salon-video.MOV';
  const salonVideoPoster = 'salon-video-poster.png';
  const modal = document.getElementById('tourModal');
  const modalContent = document.getElementById('tourModalContent');
  let modalScrollY = 0;
  let modalClearTimer = 0;

  function escapeHtml(value){
    return String(value || '').replace(/[&<>"']/g, (char) => ({
      '&':'&amp;',
      '<':'&lt;',
      '>':'&gt;',
      '"':'&quot;',
      "'":'&#39;'
    }[char]));
  }

  function findTourImage(tourName){
    const trigger = Array.from(document.querySelectorAll('[data-tour]')).find((item) => item.dataset.tour === tourName);
    const card = trigger ? trigger.closest('article') : null;
    const image = card ? card.querySelector('img') : null;
    return image ? image.currentSrc || image.src : '';
  }

  function getTourData(tourName){
    const data = details[tourName] || {
      kicker:'Подробности экскурсии',
      title:tourName || 'Экскурсия',
      meta:['время уточним','цена по запросу'],
      text:'Описание этого маршрута можно дополнить позже.',
      points:['основные точки','остановки','фото'],
      includes:['подбор времени','ответ в Telegram'],
      hasMap:false
    };
    return data;
  }

  function getModalLead(text){
    const value = String(text || '').trim();
    if(!value) return 'Спокойный маршрут с красивыми остановками и ритмом, который легко подстроить под вашу поездку.';
    const sentenceEnd = value.search(/[.!?]/);
    const firstSentence = sentenceEnd >= 0 ? value.slice(0, sentenceEnd + 1) : value;
    return firstSentence.length > 165 ? firstSentence.slice(0, 154).trim() + '...' : firstSentence;
  }

  function getModalHighlights(data){
    const source = []
      .concat(data.points || [])
      .filter(Boolean);
    const unique = [];
    source.forEach(function(item){
      const text = String(item).trim();
      if(text && !unique.some(existing => existing.toLowerCase() === text.toLowerCase())){
        unique.push(text);
      }
    });
    return unique.slice(0, 24);
  }

  function getModalIncludedSection(data){
    const baseItems = hasVanComfort(data)
      ? ['трансфер из любой точки города','сопровождение гида','сопровождение на маршруте'].concat(data.includes || [])
      : (data.includes || []);
    const items = baseItems
      .map((item) => String(item || '').trim())
      .filter(Boolean)
      .filter((item, index, array) => array.findIndex((value) => value.toLowerCase() === item.toLowerCase()) === index)
      .slice(0, 6);
    if(!items.length) return '';
    return `
      <section class="tour-modal-included" aria-label="Что включено в стоимость">
        <h3 class="tour-modal-included-title">Что включено в стоимость</h3>
        <div class="tour-modal-included-list">
          ${items.map((item) => `<span class="tour-modal-included-item">${escapeHtml(item)}</span>`).join('')}
        </div>
      </section>
    `;
  }

  function hasVanComfort(data){
    const text = [
      data.kicker,
      data.title,
      data.text,
      ...(data.meta || []),
      ...(data.includes || [])
    ].join(' ').toLowerCase();
    const hasTransport = /(минивэн|загород|за город|выезд|трансфер|поездк)/i.test(text);
    const isPureWalk = /(пешком|пешая|пешеходн)/i.test(text) && !hasTransport;
    return hasTransport && !isPureWalk;
  }

  function getModalRouteSection(data){
    const hasYandexRoute = !!(data.mapSrc || data.mapImage);
    if(!hasYandexRoute) return '';

    const mapContent = data.mapSrc ? `
      <div class="tour-modal-route-map">
        <iframe src="${escapeHtml(data.mapSrc)}" loading="lazy" title="Маршрут на Яндекс.Картах"></iframe>
      </div>
    ` : data.mapImage ? `
      <a class="tour-modal-route-map" href="${escapeHtml(data.mapUrl || data.mapImage)}" target="_blank" rel="noopener">
        <img src="${escapeHtml(data.mapImage)}" alt="Маршрут на Яндекс.Картах" loading="lazy" decoding="async">
      </a>
    ` : '';

    return `
      <section class="tour-modal-route" aria-label="Маршрут">
        <button class="tour-modal-route-toggle" type="button" data-route-toggle aria-expanded="false">Показать маршрут</button>
        <div class="tour-modal-route-panel" hidden>
          ${mapContent}
        </div>
      </section>
    `;
  }

  function isWalkingRoute(data){
    const text = [
      data.kicker,
      data.title,
      data.text,
      ...(data.meta || []),
      ...(data.includes || [])
    ].join(' ').toLowerCase();
    const hasTransport = /(минивэн|загород|за город|выезд|трансфер|поездк)/i.test(text);
    return /(пешком|пешая|пешеходн|пеший)/i.test(text) && !hasTransport;
  }

 function getEditorialSubtitle(data, showVan){
    if(showVan) return 'Частный маршрут в спокойном ритме, с остановками и временем для атмосферы.';
    if(isWalkingRoute(data)) return 'Городская прогулка с живыми историями и вниманием к деталям.';
    return 'Авторский маршрут для неспешного знакомства с Казанью и Татарстаном.';
  }

  function normalizeAudienceText(value){
    const text = String(value || '').replace(/\s+/g, ' ').trim();
    const match = text.match(/до\s*\d+\s*(?:человек|чел\.?|гост(?:я|ей)?|пассажир(?:а|ов)?)/i);
    if(!match) return '';
    return match[0]
      .replace(/человек|чел\.?|пассажир(?:а|ов)?/gi, 'гостей')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function getModalAudience(data, showVan, walkingRoute){
    const metaAudience = (data.meta || []).map(normalizeAudienceText).find(Boolean);
    if(metaAudience) return metaAudience;
    if(showVan) return 'до 5 гостей';
    if(walkingRoute) return 'до 7 гостей';
    return '';
  }

  function getModalImportantSection(data, showVan, walkingRoute){
    const customText = String(data.importantText || '').trim();
    const startText = showVan
      ? 'Маршрут на минивэне продуман по времени и начинается у Казанского кремля; если нужно, заберём из удобной точки города.'
      : walkingRoute
        ? 'Место встречи — у Казанского кремля.'
        : 'Старт маршрута согласуем заранее.';
    const importantText = customText || `Цена указана за маршрут для вашей компании. ${startText} Дополнительные расходы, если они есть, уточняем заранее.`;
    return `
      <section class="tour-modal-important" aria-label="Важно знать">
        <h3 class="tour-modal-important-title">Важно знать</h3>
        <p class="tour-modal-important-text">${escapeHtml(importantText)}</p>
      </section>
    `;
  }

  function renderModalContent(data){
    const title = escapeHtml(data.title);
    const image = escapeHtml(data.image || modalImages[data.title] || findTourImage(data.title) || modalImages['Обзорная Казань']);
    const description = escapeHtml(data.text || getModalLead(data.text));
    const points = getModalHighlights(data)
      .map((item) => `<span class="tour-modal-point-chip">${escapeHtml(item)}</span>`)
      .join('');
    const showVan = hasVanComfort(data);
    const walkingRoute = isWalkingRoute(data);
    const isFeaturedRoute = Boolean(data.featuredCallout || data.featuredDeal || data.featuredLabel);
    const overline = escapeHtml(data.featuredLabel || data.kicker || (data.meta || [])[0] || 'Маршрут');
    const subtitle = escapeHtml(getEditorialSubtitle(data, showVan));
    const duration = escapeHtml((data.meta && data.meta[0]) || '');
    const price = escapeHtml((data.meta || []).find((item) => /₽|руб|цена/i.test(String(item))) || '');
    const audience = escapeHtml(getModalAudience(data, showVan, walkingRoute));
    const keyFacts = [duration, audience, price].filter(Boolean);
    const keyFactsSection = keyFacts.length
      ? `<div class="tour-modal-keyfacts" aria-label="Ключевые параметры маршрута">${keyFacts.map((item) => `<span class="tour-modal-keyfact">${item}</span>`).join('')}</div>`
      : '';
    const durationNote = duration
      ? '<p class="tour-modal-duration-summary">Продолжительность ориентировочная: зависит от темпа, дороги и времени на остановках.</p>'
      : '';
    const featuredSection = isFeaturedRoute
      ? `<section class="tour-modal-featured" aria-label="Почему стоит выбрать этот маршрут">
          <p class="tour-modal-featured-text">${escapeHtml(data.featuredCallout || '')}</p>
          ${data.featuredDeal ? `<p class="tour-modal-featured-deal">${escapeHtml(data.featuredDeal)}</p>` : ''}
        </section>`
      : '';
    const routeSection = getModalRouteSection(data);
    const includedSection = getModalIncludedSection(data);
    const importantSection = getModalImportantSection(data, showVan, walkingRoute);
    const actionNote = escapeHtml(data.actionNote || 'Напишите даты и количество гостей — предложим удобный маршрут и формат поездки.');
    const vanSection = showVan ? `
      <section class="tour-modal-van" aria-label="Комфорт поездки">
        <div class="tour-modal-van-image">
          <img src="${escapeHtml(modalVanPhoto)}" alt="Белый минивэн у набережной Казани" loading="lazy" decoding="async">
        </div>
        <div class="tour-modal-van-copy">
          <h3 class="tour-modal-van-title">Минивэн до 5 гостей</h3>
          <p class="tour-modal-van-text">Поездки проходят в небольших группах — спокойно, без спешки и с комфортными остановками по маршруту.</p>
        </div>
      </section>
    ` : '';

    modal.dataset.routeType = walkingRoute ? 'walking' : 'transport';
    modal.dataset.priority = isFeaturedRoute ? 'featured' : 'standard';
    modalContent.innerHTML = `
      <div class="tour-modal-hero">
        <img src="${image}" alt="${title}" loading="lazy" decoding="async">
      </div>
      <div class="tour-modal-body">
        <header class="tour-modal-header">
          <div class="tour-modal-overline">${overline}</div>
          <h2 class="tour-modal-title" id="tourModalTitle">${title}</h2>
          <p class="tour-modal-subtitle">${subtitle}</p>
          ${keyFactsSection}
          ${durationNote}
          ${featuredSection}
        </header>
        <p class="tour-modal-intro">${description}</p>
        <div class="tour-modal-compact-points"><span class="tour-modal-points-label">Что вы увидите</span>${points}</div>
        ${routeSection}
        <section class="tour-modal-guide" aria-label="Гид маршрута">
          <div class="tour-modal-guide-photo">
            <img src="${escapeHtml(modalGuidePhoto)}" alt="Лилия, гид-историк" loading="lazy" decoding="async">
          </div>
          <div class="tour-modal-guide-copy">
            <p class="tour-modal-guide-overline">Маршрут ведёт</p>
            <h3 class="tour-modal-guide-name">Лилия</h3>
            <p class="tour-modal-guide-subtitle">Аккредитованный гид-историк · 200+ экскурсий</p>
            <p class="tour-modal-guide-text">Комфортный темп, живые детали и возможность задавать вопросы по ходу маршрута.</p>
          </div>
        </section>
        ${vanSection}
        ${includedSection}
        ${importantSection}
        <div class="tour-modal-actions">
          <p class="tour-modal-actions-note">${actionNote}</p>
          <div class="tour-modal-action-buttons">
            <button class="btn btn-dark" type="button" data-modal-message="max">
              <span class="max-icon">M</span> Подобрать
            </button>
            <button class="btn btn-blue" type="button" data-modal-message="telegram">
              <i class="fa-brands fa-telegram-plane"></i> Спросить
            </button>
          </div>
        </div>
      </div>
    `;

    modalContent.querySelectorAll('[data-modal-message]').forEach((button) => {
      button.addEventListener('click', function(){
        const type = button.getAttribute('data-modal-message') || 'max';
        const message = window.getRouteMessage ? window.getRouteMessage(data.title) : '';
        if(window.openMessengerWithText) window.openMessengerWithText(type, message);
      });
    });

    modalContent.querySelectorAll('[data-route-toggle]').forEach((button) => {
      button.addEventListener('click', function(){
        const panel = button.nextElementSibling;
        const isOpen = button.getAttribute('aria-expanded') === 'true';
        button.setAttribute('aria-expanded', String(!isOpen));
        button.textContent = isOpen ? 'Показать маршрут' : 'Скрыть маршрут';
        if(panel) panel.hidden = isOpen;
      });
    });
  }

  function renderSalonVideoContent(){
    modalContent.innerHTML = `
      <div class="salon-video-modal">
        <div class="salon-video-frame">
          <video controls playsinline preload="metadata" poster="${escapeHtml(salonVideoPoster)}">
            <source src="${escapeHtml(salonVideoSrc)}">
            Ваш браузер не поддерживает видео.
          </video>
        </div>
        <div class="salon-video-copy">
          <div class="tour-modal-kicker">Минивэн</div>
          <h2 class="tour-modal-title" id="tourModalTitle">Видео салона</h2>
          <p class="tour-modal-text">Короткий обзор пространства внутри минивэна перед поездкой.</p>
        </div>
      </div>
    `;
  }

  function lockBodyScroll(){
    if(document.body.classList.contains('modal-open')) return;
    modalScrollY = window.scrollY || document.documentElement.scrollTop || 0;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.top = `-${modalScrollY}px`;
    document.body.style.left = '0';
    document.body.style.right = '0';
    if(scrollbarWidth > 0) document.body.style.paddingRight = `${scrollbarWidth}px`;
    document.body.classList.add('modal-open');
  }

  function unlockBodyScroll(options){
    const shouldRestore = !(options && options.restore === false);
    const scrollY = modalScrollY;
    const previousScrollBehavior = document.documentElement.style.scrollBehavior;
    document.documentElement.style.scrollBehavior = 'auto';
    document.body.classList.remove('modal-open');
    document.body.style.top = '';
    document.body.style.left = '';
    document.body.style.right = '';
    document.body.style.paddingRight = '';
    if(shouldRestore) window.scrollTo(0, scrollY);
    requestAnimationFrame(function(){
      document.documentElement.style.scrollBehavior = previousScrollBehavior;
    });
  }

  function openModal(tourName){
    if(!modal || !modalContent) return;
    clearTimeout(modalClearTimer);
    const data = getTourData(tourName);
    renderModalContent(data);
    lockBodyScroll();
    modal.classList.add('show');
    modal.setAttribute('aria-hidden', 'false');
    const closeBtn = modal.querySelector('.tour-modal-close');
    if(closeBtn) closeBtn.focus({ preventScroll:true });
  }

  function openSalonVideo(){
    if(!modal || !modalContent) return;
    clearTimeout(modalClearTimer);
    renderSalonVideoContent();
    lockBodyScroll();
    modal.classList.add('show');
    modal.setAttribute('aria-hidden', 'false');
    const closeBtn = modal.querySelector('.tour-modal-close');
    if(closeBtn) closeBtn.focus({ preventScroll:true });
  }

  function closeModal(options){
    if(!modal || !modal.classList.contains('show')) return;
    clearTimeout(modalClearTimer);
    modal.classList.remove('show');
    modal.setAttribute('aria-hidden', 'true');
    unlockBodyScroll(options);
    modalClearTimer = setTimeout(function(){
      if(!modal.classList.contains('show')) modalContent.innerHTML = '';
    }, 260);
  }

  window.openModal = openModal;
  window.closeModal = closeModal;
  window.openTourDetails = openModal;
  window.closeTourDetails = closeModal;
  window.openSalonVideo = openSalonVideo;

  if(modal){
    modal.addEventListener('click', function(e){
      if(e.target.closest('[data-modal-close]')){
        e.preventDefault();
        closeModal();
      }
    });
  }

  document.addEventListener('keydown', function(e){
    if(e.key === 'Escape'){
      closeModal();
    }
  });

  window.toggleExtraTours = function(){
    const extra = document.querySelectorAll('.extra-tour');
    const btn = document.getElementById('showMoreBtn');
    const shouldShow = Array.from(extra).some(card => card.classList.contains('hidden'));

    extra.forEach(card => card.classList.toggle('hidden', !shouldShow));

    if(btn) btn.textContent = shouldShow ? 'Скрыть дополнительные маршруты' : 'Показать ещё маршруты';
  };

  document.addEventListener('click', function(e){
    const tourPageLink = e.target.closest('a.tour-btn[href][data-tour]');
    if(tourPageLink){
      const pageUrl = normalizeTourPageUrl(getTourPageUrl(tourPageLink.dataset.tour) || tourPageLink.getAttribute('href'));
      if(pageUrl){
        e.preventDefault();
        window.location.href = pageUrl;
        return;
      }
    }

    const salonVideoBtn = e.target.closest('[data-action="salon-video"]');
    if(salonVideoBtn){
      e.preventDefault();
      window.openSalonVideo();
      return;
    }

    const bookBtn = e.target.closest('[data-action="book"], .tour-btn--book');
    if(bookBtn){
      e.preventDefault();
      goBooking(bookBtn.dataset.tour || '');
      return;
    }

    const detailsBtn = e.target.closest('[data-action="details"], .js-open-details');
    if(detailsBtn){
      e.preventDefault();
      if(openTourPage(detailsBtn.dataset.tour)) return;
      window.openTourDetails(detailsBtn.dataset.tour);
      return;
    }

    const routesBtn = e.target.closest('[data-action="toggle-routes"]');
    if(routesBtn){
      e.preventDefault();
      window.toggleExtraTours();
      return;
    }
  });
})();

// ── Russian phone mask (+7) for all #phoneInput fields ──
(function() {
  const PHONE_TEMPLATE = '+7 (___) ___-__-__';
  const SLOT_POSITIONS = [4, 5, 6, 9, 10, 11, 13, 14, 16, 17];
  const FIRST_SLOT_POS = SLOT_POSITIONS[0];

  function normalizePhoneDigits(value) {
    let digits = String(value || '').replace(/\D/g, '');
    if (digits.length === 11 && (digits[0] === '7' || digits[0] === '8')) digits = digits.slice(1);
    return digits.slice(0, 10);
  }

  function formatPhoneValue(digits) {
    const chars = PHONE_TEMPLATE.split('');
    for (let i = 0; i < SLOT_POSITIONS.length; i++) {
      chars[SLOT_POSITIONS[i]] = digits[i] || '_';
    }
    return chars.join('');
  }

  function caretToDigitIndex(caretPos) {
    let index = 0;
    for (let i = 0; i < SLOT_POSITIONS.length; i++) {
      if (SLOT_POSITIONS[i] < caretPos) index += 1;
    }
    return Math.max(0, Math.min(10, index));
  }

  function digitIndexToCaret(index) {
    if (index <= 0) return FIRST_SLOT_POS;
    if (index >= SLOT_POSITIONS.length) return PHONE_TEMPLATE.length;
    return SLOT_POSITIONS[index];
  }

  function getDigitsFromInput(input) {
    const cachedDigits = input?.dataset.phoneDigits;
    if (typeof cachedDigits === 'string') return normalizePhoneDigits(cachedDigits);
    return normalizePhoneDigits(input?.value || '');
  }

  function renderMaskedValue(input, digits, caretDigitIndex) {
    const isFocused = document.activeElement === input;
    const showMask = isFocused || digits.length > 0;
    input.dataset.phoneDigits = digits;
    input.dataset.maskRendering = '1';
    input.value = showMask ? formatPhoneValue(digits) : '';
    input.dataset.maskRendering = '';

    if (typeof caretDigitIndex === 'number' && isFocused) {
      const caretPos = digitIndexToCaret(caretDigitIndex);
      requestAnimationFrame(function() {
        input.setSelectionRange(caretPos, caretPos);
      });
    }
  }

  function replaceDigits(digits, startIndex, endIndex, insertText) {
    const left = digits.slice(0, startIndex);
    const right = digits.slice(endIndex);
    const insertDigits = normalizePhoneDigits(insertText);
    return (left + insertDigits + right).slice(0, 10);
  }

  function focusCaretToNextGap(input, digits) {
    const nextIndex = Math.min(digits.length, 10);
    const caretPos = digitIndexToCaret(nextIndex);
    requestAnimationFrame(function() {
      input.setSelectionRange(caretPos, caretPos);
    });
  }

  function getSelectedDigitRange(input) {
    const start = input.selectionStart ?? FIRST_SLOT_POS;
    const end = input.selectionEnd ?? start;
    return {
      start: caretToDigitIndex(start),
      end: caretToDigitIndex(end)
    };
  }

  function initPhoneMask(input) {
    if (!input || input.dataset.phoneMaskReady === '1') return;
    input.dataset.phoneMaskReady = '1';
    input.dataset.phoneDigits = normalizePhoneDigits(input.value);

    input.addEventListener('focus', function() {
      const digits = getDigitsFromInput(input);
      renderMaskedValue(input, digits);
      focusCaretToNextGap(input, digits);
    });

    input.addEventListener('blur', function() {
      const digits = getDigitsFromInput(input);
      if (!digits.length) {
        input.dataset.maskRendering = '1';
        input.value = '';
        input.dataset.maskRendering = '';
        input.dataset.phoneDigits = '';
      } else {
        renderMaskedValue(input, digits);
      }
    });

    input.addEventListener('click', function() {
      if (document.activeElement !== input) return;
      const caret = input.selectionStart ?? FIRST_SLOT_POS;
      if (caret < FIRST_SLOT_POS) {
        requestAnimationFrame(function() {
          input.setSelectionRange(FIRST_SLOT_POS, FIRST_SLOT_POS);
        });
      }
    });

    input.addEventListener('keydown', function(event) {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const key = event.key;
      const digits = getDigitsFromInput(input);
      const range = getSelectedDigitRange(input);
      const rangeStart = Math.max(0, Math.min(range.start, digits.length));
      const rangeEnd = Math.max(rangeStart, Math.min(range.end, digits.length));

      if (/^\d$/.test(key)) {
        event.preventDefault();
        const nextDigits = replaceDigits(digits, rangeStart, rangeEnd, key);
        const nextCaret = Math.min(rangeStart + 1, nextDigits.length);
        renderMaskedValue(input, nextDigits, nextCaret);
        return;
      }

      if (key === 'Backspace') {
        event.preventDefault();
        if (rangeStart !== rangeEnd) {
          const nextDigits = replaceDigits(digits, rangeStart, rangeEnd, '');
          renderMaskedValue(input, nextDigits, rangeStart);
          return;
        }
        if (rangeStart <= 0) {
          renderMaskedValue(input, digits, 0);
          return;
        }
        const removeAt = rangeStart - 1;
        const nextDigits = digits.slice(0, removeAt) + digits.slice(rangeStart);
        renderMaskedValue(input, nextDigits, removeAt);
        return;
      }

      if (key === 'Delete') {
        event.preventDefault();
        if (rangeStart !== rangeEnd) {
          const nextDigits = replaceDigits(digits, rangeStart, rangeEnd, '');
          renderMaskedValue(input, nextDigits, rangeStart);
          return;
        }
        if (rangeStart >= digits.length) {
          renderMaskedValue(input, digits, rangeStart);
          return;
        }
        const nextDigits = digits.slice(0, rangeStart) + digits.slice(rangeStart + 1);
        renderMaskedValue(input, nextDigits, rangeStart);
        return;
      }

      if (key === 'Home') {
        event.preventDefault();
        renderMaskedValue(input, digits, 0);
        return;
      }

      if (key === 'End') {
        event.preventDefault();
        renderMaskedValue(input, digits, digits.length);
        return;
      }

      const allowedKeys = ['Tab', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Shift', 'CapsLock', 'Enter', 'Escape'];
      if (!allowedKeys.includes(key) && key.length === 1) {
        event.preventDefault();
      }
    });

    input.addEventListener('paste', function(event) {
      event.preventDefault();
      const text = event.clipboardData?.getData('text') || '';
      if (!text) return;
      const digits = getDigitsFromInput(input);
      const range = getSelectedDigitRange(input);
      const nextDigits = replaceDigits(digits, range.start, range.end, text);
      const pastedDigits = normalizePhoneDigits(text);
      const nextCaret = Math.min(range.start + pastedDigits.length, nextDigits.length);
      renderMaskedValue(input, nextDigits, nextCaret);
    });

    input.addEventListener('input', function() {
      if (input.dataset.maskRendering === '1') return;
      const raw = input.value;
      const caret = input.selectionStart ?? raw.length;
      const rawBeforeCaret = raw.slice(0, caret);
      let digitsBeforeCaret = rawBeforeCaret.replace(/\D/g, '');
      if (/^\s*\+?\s*7/.test(rawBeforeCaret)) digitsBeforeCaret = digitsBeforeCaret.replace(/^7/, '');
      const caretDigitIndex = Math.max(0, Math.min(10, digitsBeforeCaret.length));
      const nextDigits = normalizePhoneDigits(raw);
      renderMaskedValue(input, nextDigits, caretDigitIndex);
    });

    renderMaskedValue(input, getDigitsFromInput(input));
  }

  function initPhoneMasks() {
    document.querySelectorAll('[id="phoneInput"]').forEach(initPhoneMask);
  }

  function getPhoneDigits(value) {
    return normalizePhoneDigits(value);
  }

  window.getPhoneDigits = getPhoneDigits;
  window.isPhoneComplete = function(value) {
    return getPhoneDigits(value).length === 10;
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initPhoneMasks);
  } else {
    initPhoneMasks();
  }
})();

/** Booking API: try REST paths first (Python dev server), then api.php (hosting PHP). */
async function fetchBookingApi(action, params, options) {
  const opts = options || {};
  const qs = new URLSearchParams();
  Object.keys(params || {}).forEach(function(key) {
    const val = params[key];
    if (val !== undefined && val !== null && val !== '') qs.set(key, String(val));
  });
  const urls = [];
  if (action === 'available-dates') {
    urls.push('/api/available-dates?' + qs.toString());
  } else if (action === 'can-book') {
    urls.push('/api/can-book?' + qs.toString());
  } else if (action === 'booking') {
    urls.push('/api/booking');
  }
  const qsPhp = new URLSearchParams(qs);
  qsPhp.set('action', action);
  urls.push('/api.php?' + qsPhp.toString());

  let lastError = null;
  for (let i = 0; i < urls.length; i += 1) {
    const url = urls[i];
    try {
      const resp = await fetch(url, {
        method: opts.method || 'GET',
        headers: opts.headers,
        body: opts.body,
        credentials: opts.credentials || 'same-origin',
      });
      if (!resp.ok) {
        lastError = new Error('http_' + resp.status);
        continue;
      }
      const text = await resp.text();
      if (/^\s*<\?php/i.test(text) || /^\s*<!DOCTYPE/i.test(text) || /^\s*<html/i.test(text)) {
        lastError = new Error('not_json');
        continue;
      }
      let data;
      try {
        data = JSON.parse(text);
      } catch (parseErr) {
        lastError = parseErr;
        continue;
      }
      if (data && data.ok === false) {
        if (action === 'can-book' || action === 'booking') return data;
        lastError = new Error(data.error || 'api_error');
        continue;
      }
      return data;
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError || new Error('api_failed');
}

// ── Booking sheet: date → guests → contacts → summary ──
(function() {
  const form = document.getElementById('bookingForm');
  if (!form) return;

  const MOBILE_MQ = window.matchMedia('(max-width: 1023px)');
  const HOME_SHEET_MQ = window.matchMedia('(max-width: 760px)');
  const widget = form.closest('.booking-widget');
  const sheet = document.getElementById('bookingSheet');
  const bookingRoot = document.getElementById('bookingSection');
  const nameInput = document.getElementById('nameInput');
  const phoneInput = document.getElementById('phoneInput');
  const telegramInput = document.getElementById('telegramInput');
  const tourSelect = document.getElementById('tourSelect');
  const consentCheck = document.getElementById('bookingConsent');
  const consentLabel = document.getElementById('bookingConsentLabel');
  const nameField = nameInput?.closest('.field--airy') || nameInput?.closest('.field');
  const phoneField = phoneInput?.closest('.field--airy') || phoneInput?.closest('.field');
  const tourField = tourSelect?.closest('.field');
  const calendarWrap = form.querySelector('.booking-calendar-wrap');
  const dateStep = form.querySelector('.booking-step[data-step="1"]');
  const note = document.getElementById('bookingNote');
  const submitBtn = document.getElementById('bookingSubmit') || form.querySelector('.booking-submit-btn[type="submit"]');
  const stepNextBtn = document.getElementById('bookingStepNext');
  const stepBackBtn = document.getElementById('bookingStepBack');
  const isCatalogMode = Boolean(widget?.classList.contains('booking-widget--catalog'));
  const submitDefaultLabel = submitBtn?.dataset.defaultLabel || submitBtn?.textContent || 'Забронировать тур';
  const calGrid = document.getElementById('calGrid');
  const calMonth = document.getElementById('calMonth');
  const calPrev = document.getElementById('calPrev');
  const calNext = document.getElementById('calNext');
  const selectedDateInput = document.getElementById('selectedDate');
  const guestCountInput = document.getElementById('guestCount');
  const guestsDisplay = document.getElementById('guestsDisplay');
  const guestsMinus = document.getElementById('guestsMinus');
  const guestsPlus = document.getElementById('guestsPlus');
  const summaryDate = document.getElementById('summaryDate');
  const summaryGuests = document.getElementById('summaryGuests');
  const summaryPrice = document.getElementById('summaryPrice');
  const summaryTourName = document.getElementById('summaryTourName');
  const summaryImg = form.querySelector('.booking-summary-img');
  const mobileBar = document.getElementById('bookingMobileBar');
  const isSheetMode = Boolean(sheet);
  const steps = Array.from(form.querySelectorAll('.booking-step'));
  const stepIndicators = Array.from(form.querySelectorAll('[data-step-indicator]'));
  const maxGuests = parseInt(widget?.dataset.maxGuests || (isCatalogMode ? '7' : '5'), 10) || (isCatalogMode ? 7 : 5);

  let calDate = new Date();
  calDate.setDate(1);
  let scheduleByDate = {};
  let availabilityByDate = {};
  let scheduleReady = false;
  let selectedDateStr = '';
  let guestCount = parseInt(guestCountInput?.value || '2', 10) || 2;
  let currentStep = 1;

  const months = ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
  const monthsGen = ['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
  const weekdays = ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];

  function isMobileBooking() {
    return MOBILE_MQ.matches;
  }

  function pad(n) { return n < 10 ? '0' + n : '' + n; }

  function formatDateStr(year, month, day) {
    return year + '-' + pad(month + 1) + '-' + pad(day);
  }

  function formatDisplayDate(dateStr) {
    if (!dateStr) return '';
    const parts = dateStr.split('-');
    if (parts.length !== 3) return dateStr;
    const day = parseInt(parts[2], 10);
    const month = monthsGen[parseInt(parts[1], 10) - 1] || parts[1];
    return day + ' ' + month;
  }

  function guestsLabel(n) {
    const mod10 = n % 10;
    const mod100 = n % 100;
    if (mod100 >= 11 && mod100 <= 14) return n + ' гостей';
    if (mod10 === 1) return n + ' гость';
    if (mod10 >= 2 && mod10 <= 4) return n + ' гостя';
    return n + ' гостей';
  }

  function getSelectedTourMeta() {
    const selectedOption = tourSelect?.selectedOptions?.[0] || null;
    const fallbackName = (widget?.dataset.tourName || '').trim();
    return {
      tourName: (selectedOption?.value || fallbackName || '').trim(),
      price: (selectedOption?.dataset?.price || widget?.dataset.price || '').trim(),
      image: (selectedOption?.dataset?.image || widget?.dataset.tourImage || '').trim(),
      priceNote: (selectedOption?.dataset?.priceNote || widget?.dataset.priceNote || '').trim(),
    };
  }

  function getTourForBooking() {
    if (tourSelect && tourSelect.value) return tourSelect.value.trim();
    return (widget?.dataset.tourName || '').trim();
  }

  function parseDurationHours(text) {
    const raw = String(text || '').toLowerCase().replace(',', '.');
    const match = raw.match(/(\d+(?:\.\d+)?)/);
    if (!match) return 3;
    let value = parseFloat(match[1]);
    if (/мин/.test(raw) && !/час/.test(raw)) value /= 60;
    return value;
  }

  function isEveningTourName(name) {
    return /вечерн/i.test(name || '');
  }

  function durationForTourName(name) {
    const lower = String(name || '').toLowerCase();
    if (lower.includes('большой тур')) return 10;
    if (lower.includes('татарстан')) return 10;
    if (lower.includes('голубые') || lower.includes('свияжск') || lower.includes('раиф')) return 6;
    if (lower.includes('обзорная')) return 2.5;
    if (isEveningTourName(lower)) return 2;
    return 3;
  }

  function getDaySchedule(dateStr) {
    return scheduleByDate[dateStr] || null;
  }

  function canBookTourOnDate(dateStr, tourName) {
    if (!dateStr || !scheduleReady) return false;
    const entry = availabilityByDate[dateStr];
    if (entry) return Boolean(entry.available);

    const hasAvailabilityMap = Object.keys(availabilityByDate).length > 0;
    const state = getDaySchedule(dateStr);
    if (state && state.blocked) return false;

    if (!hasAvailabilityMap) {
      const tour = (tourName || getTourForBooking()).trim();
      if (state && Object.prototype.hasOwnProperty.call(state, 'availableForTour')) {
        return Boolean(state.availableForTour);
      }
      if (!tour) return !(state && state.full);
      const hours = widget?.dataset.duration
        ? parseDurationHours(widget.dataset.duration)
        : durationForTourName(tour);
      const isEvening = isEveningTourName(tour);
      const bookings = (state && state.bookings) || [];
      if (state && state.full) return false;
      if (bookings.some(function(b) { return b.kind === 'long'; })) return false;
      if (hours >= 4) return bookings.length === 0;
      if (bookings.length >= 2) return false;
      if (isEvening && bookings.some(function(b) { return b.kind === 'evening'; })) return false;
      return true;
    }

    return false;
  }

  async function verifyDateOnServer(dateStr, tourName) {
    if (!dateStr) return { available: false, error: 'Выберите дату' };
    const tour = (tourName || getTourForBooking()).trim();
    if (!canBookTourOnDate(dateStr, tour)) {
      return { available: false, error: 'На эту дату нет свободного места. Выберите другой день.' };
    }
    try {
      const qs = new URLSearchParams({ date: dateStr });
      if (tour) qs.set('tour', tour);
      let data = null;
      try {
        data = await fetchBookingApi('can-book', {
          date: dateStr,
          tour: tour || undefined,
        });
      } catch (err) {
        return { available: true, error: '' };
      }
      if (!data || data.ok !== true) {
        return { available: true, error: '' };
      }
      return {
        available: Boolean(data.available),
        error: data.error || 'На эту дату нет свободного места. Выберите другой день.',
      };
    } catch (err) {
      return { available: true, error: '' };
    }
  }

  function syncSelectedDateWithSchedule() {
    if (!selectedDateStr) return;
    if (!canBookTourOnDate(selectedDateStr, getTourForBooking())) {
      selectedDateStr = '';
      if (selectedDateInput) selectedDateInput.value = '';
      updateBookingSummary();
    }
  }

  function rejectUnavailableDate() {
    dateStep?.classList.add('is-alert');
    syncSelectedDateWithSchedule();
    renderCalendar();
    focusInvalidField('date');
    return false;
  }

  function scrollToDatePicker() {
    calendarWrap?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function clearValidationAlerts() {
    dateStep?.classList.remove('is-alert');
    consentLabel?.classList.remove('is-alert');
    nameField?.classList.remove('is-alert');
    phoneField?.classList.remove('is-alert');
    tourField?.classList.remove('is-alert');
  }

  function clearNote() {
    if (note) {
      note.textContent = '';
      note.classList.remove('is-error', 'is-success');
      note.style.color = '';
      note.hidden = true;
    }
    clearValidationAlerts();
  }

  function focusInvalidField(kind) {
    if (kind === 'date') {
      if (isSheetMode && isMobileBooking() && currentStep !== 1) setStep(1);
      window.setTimeout(scrollToDatePicker, isSheetMode && isMobileBooking() ? 120 : 0);
      return;
    }
    if (kind === 'name' || kind === 'phone') {
      if (isSheetMode && isMobileBooking() && currentStep !== 3) setStep(3);
      window.setTimeout(function() {
        const target = kind === 'name' ? nameField : phoneField;
        const input = kind === 'name' ? nameInput : phoneInput;
        target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        input?.focus({ preventScroll: true });
      }, isSheetMode && isMobileBooking() ? 120 : 0);
      return;
    }
    if (kind === 'consent') {
      if (isSheetMode && isMobileBooking() && currentStep !== 4) setStep(4);
      window.setTimeout(function() {
        consentLabel?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, isSheetMode && isMobileBooking() ? 120 : 0);
    }
  }

  function getBookingOverlay() {
    const panel = sheet?.querySelector('.booking-sheet-panel');
    if (!panel) return null;
    let overlay = panel.querySelector('.booking-send-overlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.className = 'booking-send-overlay';
      overlay.hidden = true;
      overlay.innerHTML =
        '<div class="booking-send-stage is-active" data-stage="sending">' +
          '<div class="booking-send-spinner" aria-hidden="true"></div>' +
          '<p class="booking-send-title">Отправляем заявку…</p>' +
        '</div>' +
        '<div class="booking-send-stage" data-stage="success">' +
          '<div class="booking-send-check" aria-hidden="true"><i class="fa-solid fa-check"></i></div>' +
          '<p class="booking-send-title">Заявка отправлена</p>' +
          '<p class="booking-send-sub">Подберём маршрут и ответим в MAX</p>' +
        '</div>' +
        '<div class="booking-send-stage" data-stage="error">' +
          '<p class="booking-send-title">Не удалось отправить</p>' +
          '<p class="booking-send-sub booking-send-sub--error">Попробуйте ещё раз чуть позже</p>' +
        '</div>';
      panel.appendChild(overlay);
    }
    return overlay;
  }

  function showBookingOverlay(stage) {
    const overlay = getBookingOverlay();
    if (!overlay) return;
    overlay.hidden = false;
    overlay.classList.add('is-visible');
    overlay.querySelectorAll('.booking-send-stage').forEach(function(el) {
      el.classList.toggle('is-active', el.dataset.stage === stage);
    });
  }

  function hideBookingOverlay() {
    const overlay = sheet?.querySelector('.booking-send-overlay');
    if (!overlay) return;
    overlay.classList.remove('is-visible');
    overlay.hidden = true;
  }

  function scrollToRecommendedRoutes() {
    const target = document.getElementById('vanTours')
      || document.getElementById('comboRoutes')
      || document.querySelector('.other-tours-section');
    if (!target) return;
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    target.classList.add('is-route-highlight');
    window.setTimeout(function() {
      target.classList.remove('is-route-highlight');
    }, 2200);
  }

  function finishSuccessfulBooking(message) {
    showBookingOverlay('success');
    window.setTimeout(function() {
      hideBookingOverlay();
      closeBookingSheet();
      scrollToRecommendedRoutes();
      if (typeof window.reachSiteGoal === 'function') {
        window.reachSiteGoal('booking_success_view', { tour: getTourForBooking() });
      }
    }, 1300);
  }

  function updateBookingSummary() {
    const dateText = selectedDateStr ? formatDisplayDate(selectedDateStr) : '';
    const meta = getSelectedTourMeta();
    if (summaryDate) summaryDate.textContent = dateText || '—';
    if (summaryGuests) summaryGuests.textContent = guestsLabel(guestCount);
    if (summaryTourName) summaryTourName.textContent = meta.tourName || 'Маршрут подберём';
    if (summaryPrice) summaryPrice.textContent = meta.price || 'Уточним по маршруту';
    if (summaryImg && meta.image) {
      summaryImg.src = meta.image;
      summaryImg.alt = meta.tourName || 'Маршрут';
    }
  }

  function syncGuests() {
    guestCount = Math.min(maxGuests, Math.max(1, guestCount));
    if (guestCountInput) guestCountInput.value = String(guestCount);
    if (guestsDisplay) guestsDisplay.textContent = guestsLabel(guestCount);
    if (guestsMinus) guestsMinus.disabled = guestCount <= 1;
    if (guestsPlus) guestsPlus.disabled = guestCount >= maxGuests;
    updateBookingSummary();
  }

  function applyWidgetConfig() {
    const meta = getSelectedTourMeta();
    if (summaryTourName && meta.tourName) summaryTourName.textContent = meta.tourName;
    if (summaryPrice && meta.price) summaryPrice.textContent = meta.price;
    if (summaryImg && meta.image) {
      summaryImg.src = meta.image;
      summaryImg.alt = meta.tourName;
    }
    if (mobileBar) {
      const priceEl = mobileBar.querySelector('.booking-mobile-bar-price strong');
      const noteEl = mobileBar.querySelector('.booking-mobile-bar-price span');
      if (priceEl && meta.price) priceEl.textContent = meta.price;
      if (noteEl && meta.priceNote) noteEl.textContent = meta.priceNote;
    }
  }

  function setStep(step) {
    if (!isSheetMode) return;
    currentStep = step;
    if (isMobileBooking()) {
      steps.forEach(function(el) {
        const n = parseInt(el.dataset.step, 10);
        const active = n === step;
        el.classList.toggle('is-active', active);
        el.hidden = !active;
      });
      stepIndicators.forEach(function(el) {
        const n = parseInt(el.dataset.stepIndicator, 10);
        el.classList.toggle('is-active', n === step);
        el.classList.toggle('is-done', n < step);
      });
      if (stepBackBtn) stepBackBtn.hidden = step <= 1;
      if (stepNextBtn) stepNextBtn.hidden = step >= 4;
      if (submitBtn) submitBtn.hidden = step !== 4;
    }
    if (step === 4) updateBookingSummary();
  }

  function isHomeBookingPage() {
    return Boolean(document.getElementById('homeBookingFull') && !document.body.classList.contains('seo-page'));
  }

  function expandHomeBookingSection(focusForm) {
    const homeSection = document.getElementById('bookingSection');
    const fullBlock = document.getElementById('homeBookingFull');
    if (!homeSection || !fullBlock) return;
    homeSection.classList.add('is-home-booking-expanded');
    fullBlock.removeAttribute('hidden');
    if (focusForm) {
      const firstField = document.getElementById('tourSelect') || document.getElementById('calGrid');
      window.setTimeout(function() {
        firstField?.focus?.({ preventScroll: true });
      }, 180);
    }
  }

  function openBookingSheet() {
    clearNote();
    if (isSheetMode) setStep(1);

    if (isHomeBookingPage()) {
      if (sheet) {
        sheet.classList.add('is-open');
        sheet.setAttribute('aria-hidden', 'false');
        document.body.classList.add('is-booking-open');
        if (mobileBar) mobileBar.hidden = true;
        return;
      }
      bookingRoot?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    if (isMobileBooking() && sheet) {
      sheet.classList.add('is-open');
      sheet.setAttribute('aria-hidden', 'false');
      document.body.classList.add('is-booking-open');
      if (mobileBar) mobileBar.hidden = true;
      return;
    }
    bookingRoot?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function closeBookingSheet() {
    if (!sheet) return;
    sheet.classList.remove('is-open');
    sheet.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('is-booking-open');
    if (mobileBar && isMobileBooking()) mobileBar.hidden = false;
  }

  function validateContacts() {
    if (!nameInput?.value.trim()) {
      nameField?.classList.add('is-alert');
      focusInvalidField('name');
      return false;
    }
    if (phoneInput && !window.isPhoneComplete?.(phoneInput.value)) {
      phoneField?.classList.add('is-alert');
      focusInvalidField('phone');
      return false;
    }
    return true;
  }

  function validateCatalogForm() {
    clearValidationAlerts();
    if (!scheduleReady) {
      dateStep?.classList.add('is-alert');
      focusInvalidField('date');
      return false;
    }
    if (!selectedDateStr) {
      dateStep?.classList.add('is-alert');
      focusInvalidField('date');
      return false;
    }
    if (!canBookTourOnDate(selectedDateStr, getTourForBooking())) {
      return rejectUnavailableDate();
    }
    if (!validateContacts()) return false;
    clearNote();
    return true;
  }

  function validateStep(step) {
    clearValidationAlerts();
    if (step === 1) {
      if (!scheduleReady) {
        dateStep?.classList.add('is-alert');
        focusInvalidField('date');
        return false;
      }
      if (!selectedDateStr) {
        dateStep?.classList.add('is-alert');
        focusInvalidField('date');
        return false;
      }
      if (!canBookTourOnDate(selectedDateStr, getTourForBooking())) {
        return rejectUnavailableDate();
      }
    }
    if (step === 3) {
      if (!validateContacts()) return false;
    }
    clearNote();
    return true;
  }

  function scrollToBooking() {
    if (isHomeBookingPage() || (isSheetMode && isMobileBooking())) {
      openBookingSheet();
      return;
    }
    bookingRoot?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  document.querySelectorAll('[data-open-booking]').forEach(function(btn) {
    btn.addEventListener('click', openBookingSheet);
  });
  (function initHomeCompactBooking(){
    if (!isHomeBookingPage()) return;

    document.querySelectorAll('[data-home-booking-toggle]').forEach(function(btn){
      btn.addEventListener('click', function(e){
        e.preventDefault();
        openBookingSheet();
      });
    });

    document.querySelectorAll('a[href="#bookingSection"], a[href$="#bookingSection"]').forEach(function(link){
      if (link.hasAttribute('data-home-booking-toggle')) return;
      link.addEventListener('click', function(e){
        e.preventDefault();
        openBookingSheet();
      });
    });

    document.querySelectorAll('[data-scroll-booking]').forEach(function(btn){
      btn.addEventListener('click', function(e){
        e.preventDefault();
        openBookingSheet();
      });
    });
  })();
  document.querySelectorAll('[data-scroll-booking]').forEach(function(btn) {
    btn.addEventListener('click', function(e) {
      e.preventDefault();
      scrollToBooking();
    });
  });
  window.scrollToBooking = scrollToBooking;
  window.openBookingSheet = openBookingSheet;
  document.querySelectorAll('[data-booking-close]').forEach(function(btn) {
    btn.addEventListener('click', closeBookingSheet);
  });

  document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape' && sheet?.classList.contains('is-open')) {
      closeBookingSheet();
    }
  });

  if (stepNextBtn) {
    stepNextBtn.addEventListener('click', function() {
      if (!validateStep(currentStep)) return;
      if (currentStep < 4) setStep(currentStep + 1);
    });
  }
  if (stepBackBtn) {
    stepBackBtn.addEventListener('click', function() {
      clearNote();
      if (currentStep > 1) setStep(currentStep - 1);
    });
  }

  if (guestsMinus) {
    guestsMinus.addEventListener('click', function() {
      guestCount -= 1;
      syncGuests();
    });
  }
  if (guestsPlus) {
    guestsPlus.addEventListener('click', function() {
      guestCount += 1;
      syncGuests();
    });
  }

  nameInput?.addEventListener('input', function() {
    if (nameInput.value.trim()) nameField?.classList.remove('is-alert');
  });
  phoneInput?.addEventListener('input', function() {
    if (window.isPhoneComplete?.(phoneInput.value)) phoneField?.classList.remove('is-alert');
  });
  consentCheck?.addEventListener('change', function() {
    if (consentCheck.checked) consentLabel?.classList.remove('is-alert');
  });

  function initMobileBar() {
    if (!mobileBar || !isSheetMode) return;
    mobileBar.style.bottom = '';
    if (isMobileBooking()) {
      document.body.classList.add('has-booking-bar');
      mobileBar.hidden = false;
    } else {
      document.body.classList.remove('has-booking-bar');
      mobileBar.hidden = true;
    }
  }

  MOBILE_MQ.addEventListener('change', function() {
    initMobileBar();
    if (!isMobileBooking()) {
      closeBookingSheet();
      if (isSheetMode) {
        steps.forEach(function(el) {
          el.hidden = false;
          el.classList.add('is-active');
        });
        if (submitBtn) submitBtn.hidden = false;
        if (stepNextBtn) stepNextBtn.hidden = true;
        if (stepBackBtn) stepBackBtn.hidden = true;
      }
    } else if (isSheetMode) {
      setStep(1);
    }
  });

  function normalizeSchedulePayload(data) {
    if (!data || !data.ok) return {};
    if (data.schedule && typeof data.schedule === 'object' && !Array.isArray(data.schedule)) {
      return data.schedule;
    }
    const booked = data.booked;
    if (booked && typeof booked === 'object' && !Array.isArray(booked)) {
      return booked;
    }
    if (Array.isArray(booked)) {
      const map = {};
      booked.forEach(function(dateKey) {
        if (dateKey) map[dateKey] = { blocked: false, full: true, bookings: [{ kind: 'day' }] };
      });
      return map;
    }
    return {};
  }

  function loadBookedSlots() {
    scheduleReady = false;
    availabilityByDate = {};
    renderCalendar();
    const tour = getTourForBooking();
    fetchBookingApi('available-dates', {
      year: calDate.getFullYear(),
      month: calDate.getMonth() + 1,
      tour: tour || undefined,
    })
      .then(function(data) {
        scheduleByDate = normalizeSchedulePayload(data);
        availabilityByDate = (data && data.availability) || {};
        scheduleReady = true;
        syncSelectedDateWithSchedule();
        renderCalendar();
        clearNote();
      })
      .catch(function() {
        scheduleByDate = {};
        availabilityByDate = {};
        scheduleReady = true;
        syncSelectedDateWithSchedule();
        renderCalendar();
        dateStep?.classList.add('is-alert');
      });
  }

  tourSelect?.addEventListener('change', function() {
    if (selectedDateStr && !canBookTourOnDate(selectedDateStr, getTourForBooking())) {
      selectedDateStr = '';
      if (selectedDateInput) selectedDateInput.value = '';
      updateBookingSummary();
    }
    loadBookedSlots();
  });

  function renderCalendar() {
    if (!calGrid || !calMonth) return;
    const year = calDate.getFullYear();
    const month = calDate.getMonth();
    calMonth.textContent = months[month] + ' ' + year;

    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const today = new Date();
    let html = '';

    for (let i = 0; i < 7; i++) {
      html += '<span class="booking-cal-weekday">' + weekdays[i] + '</span>';
    }

    const startOffset = firstDay === 0 ? 6 : firstDay - 1;
    for (let i = 0; i < startOffset; i++) {
      html += '<span class="booking-cal-day is-empty"></span>';
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = formatDateStr(year, month, d);
      const cellDate = new Date(year, month, d);
      cellDate.setHours(0, 0, 0, 0);
      const todayDate = new Date(today.getFullYear(), today.getMonth(), today.getDate());
      todayDate.setHours(0, 0, 0, 0);

      let cls = 'booking-cal-day';
      let disabled = false;

      if (cellDate < todayDate) {
        cls += ' is-past';
        disabled = true;
      } else if (cellDate.getTime() === todayDate.getTime()) {
        cls += ' is-today';
      }

      if (dateStr === selectedDateStr) cls += ' is-selected';

      if (!scheduleReady && cellDate >= todayDate) {
        cls += ' is-disabled is-loading';
        disabled = true;
      } else {
        const tourName = getTourForBooking();
        if (!disabled && !canBookTourOnDate(dateStr, tourName)) {
          cls += ' is-disabled is-busy is-booked';
          disabled = true;
        }
      }

      html += '<button type="button" class="' + cls + '" data-date="' + dateStr + '"' +
        (disabled ? ' disabled' : '') + '>' + d + '</button>';
    }

    calGrid.innerHTML = html;

    calGrid.querySelectorAll('.booking-cal-day:not(.is-empty):not(.is-disabled):not(.is-past)').forEach(function(btn) {
      btn.addEventListener('click', function() {
        if (!scheduleReady) return;
        const dateStr = this.dataset.date;
        if (!canBookTourOnDate(dateStr, getTourForBooking())) return;
        calGrid.querySelectorAll('.booking-cal-day').forEach(function(b) { b.classList.remove('is-selected'); });
        this.classList.add('is-selected');
        selectedDateStr = dateStr;
        if (selectedDateInput) selectedDateInput.value = dateStr;
        dateStep?.classList.remove('is-alert');
        updateBookingSummary();
        clearNote();
      });
    });
  }

  if (calPrev) {
    calPrev.addEventListener('click', function() {
      calDate.setMonth(calDate.getMonth() - 1);
      loadBookedSlots();
    });
  }
  if (calNext) {
    calNext.addEventListener('click', function() {
      calDate.setMonth(calDate.getMonth() + 1);
      loadBookedSlots();
    });
  }

  applyWidgetConfig();
  syncGuests();
  initMobileBar();
  loadBookedSlots();
  updateBookingSummary();
  clearNote();

  if (isSheetMode && isMobileBooking()) {
    setStep(1);
  } else if (sheet) {
    sheet.setAttribute('aria-hidden', 'false');
    if (submitBtn) submitBtn.hidden = false;
  }

  form.addEventListener('submit', async function(e) {
    e.preventDefault();
    clearNote();

    if (isCatalogMode) {
      if (!validateCatalogForm()) return;
    } else if (!validateStep(1) || !validateStep(3)) {
      if (!selectedDateStr) setStep(1);
      else if (!nameInput?.value.trim() || (phoneInput && !phoneInput.value.trim())) setStep(3);
      return;
    }

    if (!consentCheck?.checked) {
      consentLabel?.classList.add('is-alert');
      focusInvalidField('consent');
      if (!isCatalogMode && isMobileBooking()) setStep(4);
      if (isCatalogMode && isMobileBooking()) setStep(4);
      return;
    }

    if (!submitBtn) return;

    const tourForSubmit = getTourForBooking();
    if (!scheduleReady) {
      dateStep?.classList.add('is-alert');
      focusInvalidField('date');
      return;
    }
    if (!canBookTourOnDate(selectedDateStr, tourForSubmit)) {
      if (!isCatalogMode && isSheetMode) setStep(1);
      rejectUnavailableDate();
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Отправляем…';
    showBookingOverlay('sending');

    try {
      const data = await fetchBookingApi('booking', {}, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: nameInput.value.trim(),
          phone: phoneInput ? phoneInput.value.trim() : '',
          telegram: telegramInput ? telegramInput.value.trim() : '',
          date: selectedDateStr,
          tour: tourForSubmit,
          guests: guestCount,
          consent: consentCheck.checked,
        }),
      });

      if (data.ok) {
        if (typeof window.reachSiteGoal === 'function') {
          window.reachSiteGoal('booking_submit', { tour: tourForSubmit });
        }
        nameInput.value = '';
        if (phoneInput) phoneInput.value = '';
        if (telegramInput) telegramInput.value = '';
        selectedDateStr = '';
        if (selectedDateInput) selectedDateInput.value = '';
        guestCount = 2;
        syncGuests();
        consentCheck.checked = false;
        updateBookingSummary();
        loadBookedSlots();
        if (isCatalogMode) {
          renderCalendar();
        }
        finishSuccessfulBooking(data.message);
      } else {
        hideBookingOverlay();
        const errText = data.error || '';
        if (/дату|мест|занят|выходн/i.test(errText)) {
          if (!isCatalogMode && isSheetMode) setStep(1);
          loadBookedSlots();
          rejectUnavailableDate();
        } else {
          showBookingOverlay('error');
          window.setTimeout(hideBookingOverlay, 1800);
        }
      }
    } catch (err) {
      hideBookingOverlay();
      showBookingOverlay('error');
      window.setTimeout(hideBookingOverlay, 1800);
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = submitDefaultLabel;
    }
  });
})();

(function(){
  const toggle = document.getElementById('menuToggle');
  const menu = document.getElementById('mobileMenu');

    if(toggle && menu){
      function closeMenu(){
        menu.classList.remove('show');
        toggle.setAttribute('aria-expanded', 'false');
        document.body.classList.remove('menu-open');
      }

      toggle.addEventListener('click', function(){
        const isOpen = menu.classList.toggle('show');
        toggle.setAttribute('aria-expanded', String(isOpen));
        document.body.classList.toggle('menu-open', isOpen);
      });

    function isBookingNavLink(link) {
      const href = (link.getAttribute('href') || '').trim();
      return href === '#bookingSection' || href.endsWith('#bookingSection');
    }

    menu.querySelectorAll('a').forEach(function(link) {
      link.addEventListener('click', function(e) {
        if (isBookingNavLink(link)) {
          e.preventDefault();
          closeMenu();
          if (typeof window.openBookingSheet === 'function') {
            window.openBookingSheet();
          } else {
            document.getElementById('bookingSection')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
          return;
        }
        closeMenu();
      });
    });

    document.addEventListener('click', function(e){
      if(!menu.contains(e.target) && !toggle.contains(e.target)){
        closeMenu();
      }
    });

    document.addEventListener('keydown', function(e){
      if (e.key === 'Escape') closeMenu();
    });
  }
})();

(function(){
  function escapeHtml(value){
    return String(value || '').replace(/[&<>"']/g, function(char){
      return ({
        '&':'&amp;',
        '<':'&lt;',
        '>':'&gt;',
        '"':'&quot;',
        "'":'&#39;'
      })[char];
    });
  }

  function formatTourCardsLikeListings(){
    const fitLabels = {
      'Обзорная Казань':'для первого знакомства',
      'Вечерняя Казань':'для красивого вечера',
      'Голубые озёра':'город + природа',
      'Раифский монастырь':'спокойная поездка за город',
      'Вселенский храм':'яркая архитектура рядом с городом',
      'Остров-град Свияжск':'история и виды на полдня',
      'Казанский университет — более 200 лет истории':'история, наука и городские детали',
      'Жемчужины Гостиного двора':'музей и старый центр',
      'Жемчужины Казани':'историческая прогулка',
      'Казань на стыке двух цивилизаций':'Кремль и две культуры',
      'Казань — город Зилантовых легенд':'легенды и символы города',
      'Улица Баумана и посадские чудеса':'главная улица и старый город',
      'Большой тур по Казани':'Кремль пешком + обзорная на минивэне',
      'Большой тур по Татарстану':'максимум за один день',
      'Казань и Храм всех религий':'если времени немного',
      'Казань, храм и Голубые озёра':'город, храм и природа',
      'Город и Голубые озёра':'лёгкий выезд к природе'
    };

    document.querySelectorAll('#vanTours .tour-card, #walkingTours .tour-card, #comboRoutes .tour-card').forEach(function(card){
      if(card.classList.contains('is-listing-card')) return;

      const body = card.querySelector('.tour-body');
      const meta = card.querySelector('.tour-meta');
      const bookBtn = card.querySelector('.tour-btn--book[data-tour]');
      const moreLink = card.querySelector('.tour-btn--more[href]');
      const button = bookBtn || card.querySelector('.tour-btn[data-tour]');
      if(!body || !meta) return;
      if(button && button.dataset.tour) card.dataset.tour = button.dataset.tour;
      if(moreLink && moreLink.getAttribute('href')) {
        card.dataset.pageUrl = moreLink.getAttribute('href');
      }
      const title = (button && button.dataset.tour) || (card.querySelector('h3') && card.querySelector('h3').textContent.trim()) || '';

      const spans = Array.from(meta.querySelectorAll('span'));
      const getTextByIcon = function(iconClass){
        const item = spans.find(function(span){
          return span.querySelector(iconClass);
        });
        return item ? item.textContent.trim() : '';
      };

      const price = getTextByIcon('.fa-ruble-sign') || '';
      const rawDuration = getTextByIcon('.fa-clock') || '';
      const duration = rawDuration ? `≈ ${rawDuration.replace(/^≈\s*/, '')}` : '';
      const sectionId = (card.closest('section') && card.closest('section').id) || '';
      const transportText = getTextByIcon('.fa-car-side') || getTextByIcon('.fa-van-shuttle') || getTextByIcon('.fa-person-walking') || '';
      const isWalkingSection = sectionId === 'walkingTours';
      const isMixedRoute = /пешком\s*\+\s*минивэн|Большой тур по Казани/i.test(transportText + ' ' + title);
      const transport = isWalkingSection ? 'пешком' : isMixedRoute ? 'пешком + минивэн' : 'минивэн';
      const explicitAudience = spans.find(function(span){
        return /(человек|чел\.|гост|группа|группу|одного)/i.test(span.textContent || '');
      });
      const audienceText = explicitAudience ? explicitAudience.textContent.trim() : (transport === 'пешком' ? 'до 7 гостей' : 'до 5 гостей');
      const normalizedAudience = audienceText
        .replace(/до\s*5\s*человек/i,'до 5 гостей')
        .replace(/до\s*5\s*чел\.?/i,'до 5 гостей')
        .replace(/до\s*7\s*человек/i,'до 7 гостей')
        .replace(/до\s*7\s*чел\.?/i,'до 7 гостей')
        .replace(/до\s*6\s*человек/i,'до 5 гостей')
        .replace(/до\s*6\s*чел\.?/i,'до 5 гостей')
        .replace(/1–7\s*человек/i,'до 7 гостей')
        .replace(/за\s*группу/i,'до 5 гостей')
        .replace(/за\s*одного/i,'до 5 гостей');
      const oldPrice = card.dataset.oldPrice || '';
      const metaLine = [duration, 'гид', transport, normalizedAudience].filter(Boolean).join(' · ');
      const fitLabel = fitLabels[title] || '';

      body.innerHTML = `
        ${title ? `<h3>${escapeHtml(title)}</h3>` : ''}
        ${fitLabel ? `<div class="tour-card-fit">${escapeHtml(fitLabel)}</div>` : ''}
        ${metaLine ? `<div class="tour-card-meta-line">${metaLine}</div>` : ''}
        ${price ? `<div class="tour-card-price">${oldPrice ? `<span class="tour-card-old-price">${oldPrice}</span>` : ''} ${price}</div><div class="tour-card-price-note">за группу</div>` : ''}
      `;

      card.classList.add('is-listing-card');
    });

    document.querySelectorAll('#comboRoutes .scenario-card .tour-btn').forEach(function(button){
      const card = button.closest('.scenario-card');
      if(card && button.dataset.tour) card.dataset.tour = button.dataset.tour;
      button.remove();
    });
  }

  formatTourCardsLikeListings();

  document.addEventListener('click', function(event){
    const btn = event.target.closest('.carousel-arrow');
    if(btn){
      event.preventDefault();
      event.stopPropagation();

      const actions = btn.closest('.carousel-actions');
      const sectionId = actions ? actions.dataset.target : null;
      const section = sectionId ? document.getElementById(sectionId) : null;
      const grid = section ? section.querySelector('.tours-grid, .scenario-grid') : null;
      const card = grid ? grid.querySelector('.tour-card, .scenario-card') : null;

      if(!grid || !card) return;

      const styles = window.getComputedStyle(grid);
      const gap = parseFloat(styles.columnGap || styles.gap) || 20;
      const cardWidth = card.getBoundingClientRect().width || 280;
      const amount = Math.max(cardWidth + gap, grid.clientWidth * 0.72);
      const dir = Number(btn.dataset.dir || 1);
      const nextLeft = grid.scrollLeft + (amount * dir);

      if(typeof grid.scrollTo === 'function'){
        grid.scrollTo({
          left: nextLeft,
          behavior: 'smooth'
        });
      } else {
        grid.scrollLeft = nextLeft;
      }
      return;
    }

    const detailsCard = event.target.closest('.tour-card[data-tour], .scenario-card[data-tour], .tour-card, .scenario-card');
    if(detailsCard && !event.target.closest('a, button')){
      const detailsTarget = detailsCard.querySelector('[data-action="details"], .js-open-details');
      const fallbackTitle = detailsCard.querySelector('h3');
      const tourName = detailsCard.dataset.tour || (detailsTarget && detailsTarget.dataset.tour) || (fallbackTitle && fallbackTitle.textContent.trim());
      const pageUrl = normalizeTourPageUrl(detailsCard.dataset.pageUrl || getTourPageUrl(tourName));
      if(pageUrl){
        event.preventDefault();
        window.location.href = pageUrl;
        return;
      }
      if(tourName && window.openTourDetails){
        event.preventDefault();
        window.openTourDetails(tourName);
        return;
      }
    }
  });
})();

(function(){
  const collage = document.querySelector('.gallery-collage');
  const lightbox = document.getElementById('galleryLightbox');
  if(!lightbox) return;

  const closeBtn = lightbox.querySelector('.gallery-lightbox-close');
  const lightboxImg = lightbox.querySelector('img');

  function openLightbox(src, alt){
    if(!src) return;
    if(lightboxImg){
      lightboxImg.src = src;
      lightboxImg.alt = alt || '';
    }
    lightbox.classList.add('show');
    lightbox.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }

  function closeLightbox(){
    lightbox.classList.remove('show');
    lightbox.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  if(collage){
    collage.addEventListener('click', function(){
      openLightbox();
    });
  }

  document.querySelectorAll('#tourGallery .gallery-item').forEach(function(item){
    item.addEventListener('click', function(){
      const img = item.querySelector('img');
      if(!img) return;
      openLightbox(img.currentSrc || img.src, img.alt);
    });
  });

  closeBtn?.addEventListener('click', closeLightbox);
  lightbox.addEventListener('click', function(event){
    if(event.target === lightbox) closeLightbox();
  });
  document.addEventListener('keydown', function(event){
    if(event.key === 'Escape' && lightbox.classList.contains('show')) closeLightbox();
  });
})();

/* Final single route button: under highlights only, no duplicates */
(function(){
  const specialIframes = {
    sviyazhsk: '<iframe src="https://yandex.ru/map-widget/v1/?um=constructor%3A6dd3237edcbe0f0398e62dd0979a3523c6ad02131b05dd9c7212cfd1ee08a1b2&amp;source=constructor" width="100%" height="540" frameborder="0"></iframe>',
    blueLakes: '<iframe src="https://yandex.ru/map-widget/v1/?um=constructor%3A239e55fd7f08029317be3d9009c13412f16eedc2dc4a1d559efb0edcee6b1743&amp;source=constructor" width="100%" height="540" frameborder="0"></iframe>'
  };

  function norm(s){
    return (s || '').toLowerCase().replace(/ё/g, 'е');
  }

  function isWalkingOnly(text){
    const t = norm(text);
    const walking = t.includes('пеш') || t.includes('пешеход') || t.includes('прогулк');
    const transport = t.includes('минивен') || t.includes('минивэн') || t.includes('трансфер') || t.includes('поездк') || t.includes('свияжск') || t.includes('голуб');
    return walking && !transport;
  }

  function specialRoute(text){
    const t = norm(text);
    if (t.includes('свияжск')) return 'sviyazhsk';
    if (t.includes('голуб') && (t.includes('озер') || t.includes('озера') || t.includes('оер'))) return 'blueLakes';
    return null;
  }

  function getOpenModal(){
    return document.querySelector('.tour-modal.show .tour-modal-dialog') ||
           document.querySelector('.tour-modal.show') ||
           document.querySelector('.tour-modal-dialog');
  }

  function getBody(modal){
    return modal.querySelector('.tour-modal-body') ||
           modal.querySelector('.tour-modal-scroll') ||
           modal;
  }

  function removeDuplicateButtons(modal, keep){
    modal.querySelectorAll('.tour-modal-route-toggle').forEach(function(btn){
      if (btn !== keep) btn.remove();
    });
  }

  function removeButtonsFromCTA(modal){
    modal.querySelectorAll('.tour-modal-actions .tour-modal-route-toggle, .tour-modal-action-buttons .tour-modal-route-toggle').forEach(function(btn){
      btn.remove();
    });
  }

  function findHighlightsAnchor(modal){
    const body = getBody(modal);

    const direct =
      modal.querySelector('.tour-modal-compact-points') ||
      modal.querySelector('.tour-modal-points') ||
      modal.querySelector('.tour-modal-includes');

    if (direct) return direct;

    const nodes = Array.from(modal.querySelectorAll('.tour-modal-section-title, h3, h4, p, div'));
    const title = nodes.find(function(el){ return norm(el.textContent).includes('что вас ждет'); });
    if (title) return title.nextElementSibling || title;

    return body;
  }

  function createButton(){
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tour-modal-route-toggle force-route-btn';
    btn.textContent = 'Показать маршрут';
    btn.setAttribute('aria-expanded', 'false');
    return btn;
  }

  function getMapBox(modal, btn){
    let box = modal.querySelector('.tour-modal-route-map, .tour-modal-map, .modal-route-map');
    if (!box){
      box = document.createElement('div');
      box.className = 'tour-modal-route-map';
      box.hidden = true;
      box.style.display = 'none';
    }

    if (btn && btn.parentNode){
      if (btn.nextElementSibling !== box) btn.parentNode.insertBefore(box, btn.nextSibling);
    } else if (!box.parentNode){
      getBody(modal).appendChild(box);
    }

    return box;
  }

  function placeButton(modal, btn){
    removeButtonsFromCTA(modal);
    removeDuplicateButtons(modal, btn);

    const anchor = findHighlightsAnchor(modal);
    const body = getBody(modal);

    if (anchor && anchor.parentNode){
      if (anchor.nextElementSibling !== btn) anchor.parentNode.insertBefore(btn, anchor.nextSibling);
    } else if (btn.parentNode !== body) {
      body.appendChild(btn);
    }

    btn.style.display = 'inline-flex';
    btn.style.visibility = 'visible';
    btn.style.opacity = '1';
  }

  function ensureRouteButton(){
    const modal = getOpenModal();
    if (!modal) return;

    const text = modal.textContent || '';
    const modalRoot = modal.closest('.tour-modal') || document.getElementById('tourModal');
    if ((modalRoot && modalRoot.dataset.routeType === 'walking') || isWalkingOnly(text)){
      modal.querySelectorAll('.tour-modal-route-toggle').forEach(function(btn){ btn.remove(); });
      modal.querySelectorAll('.tour-modal-route-map, .tour-modal-map, .modal-route-map').forEach(function(box){
        box.classList.remove('show', 'is-open');
        box.hidden = true;
        box.style.display = 'none';
      });
      return;
    }
    const route = specialRoute(text);
    const hasMapMarkup = !!modal.querySelector('.tour-modal-route-map iframe, .tour-modal-map iframe, .modal-route-map iframe, .tour-modal-route-map img, .tour-modal-map img, .modal-route-map img');
    if (!hasMapMarkup && !route){
      modal.querySelectorAll('.tour-modal-route-toggle').forEach(function(btn){ btn.remove(); });
      modal.querySelectorAll('.tour-modal-route-map, .tour-modal-map, .modal-route-map').forEach(function(box){
        box.classList.remove('show', 'is-open');
        box.hidden = true;
        box.style.display = 'none';
      });
      return;
    }

    let btn = modal.querySelector('.tour-modal-route-toggle');
    if (!btn) btn = createButton();

    placeButton(modal, btn);
  }

  function toggleRoute(btn){
    const modal = btn.closest('.tour-modal-dialog') ||
                  btn.closest('.tour-modal') ||
                  getOpenModal();
    if (!modal) return;

    const route = specialRoute(modal.textContent || '');
    const modalRoot = modal.closest('.tour-modal') || document.getElementById('tourModal');
    if (modalRoot && modalRoot.dataset.routeType === 'walking') return;
    const box = getMapBox(modal, btn);
    const isOpen = box.classList.contains('show') || box.classList.contains('is-open');

    if (isOpen){
      box.classList.remove('show', 'is-open');
      box.hidden = true;
      box.style.display = 'none';
      btn.textContent = 'Показать маршрут';
      btn.setAttribute('aria-expanded', 'false');
      return;
    }

    if (!box.innerHTML.trim() && route && specialIframes[route]){
      box.innerHTML = specialIframes[route];
    } else if (!box.innerHTML.trim()){
      btn.remove();
      box.remove();
      return;
    }

    box.hidden = false;
    box.style.display = 'block';
    box.classList.add('show', 'is-open');
    btn.textContent = 'Скрыть маршрут';
    btn.setAttribute('aria-expanded', 'true');

    placeButton(modal, btn);
    getMapBox(modal, btn);
  }

  function schedule(){
    setTimeout(ensureRouteButton, 0);
    setTimeout(ensureRouteButton, 80);
    setTimeout(ensureRouteButton, 250);
    setTimeout(ensureRouteButton, 600);
  }

  document.addEventListener('DOMContentLoaded', schedule);

  document.addEventListener('click', function(e){
    const routeBtn = e.target.closest('.tour-modal-route-toggle:not([data-open-route-map])');
    if (routeBtn){
      e.preventDefault();
      e.stopPropagation();
      toggleRoute(routeBtn);
      return;
    }

    if (e.target.closest('.tour-card, .scenario-card, [data-tour], [data-route], [data-modal], button, a')){
      schedule();
    }
  }, true);

  const observer = new MutationObserver(schedule);
  document.addEventListener('DOMContentLoaded', function(){
    observer.observe(document.body, {
      childList:true,
      subtree:true,
      attributes:true,
      attributeFilter:['class','style','hidden','open']
    });
  });
})();

(function(){
  function initHeroSlider(){
    const slides = Array.from(document.querySelectorAll('.hero-slide'));
    const dots = Array.from(document.querySelectorAll('[data-hero-slide]'));
    if(slides.length < 2) return;

    const isMobileHero = window.matchMedia && window.matchMedia('(max-width: 760px)').matches;

    function loadSlideImage(slide){
      const img = slide && slide.querySelector('img[data-src]');
      if(!img) return;
      img.src = img.dataset.src;
      img.removeAttribute('data-src');
    }

    if(!isMobileHero){
      loadSlideImage(slides[0]);
      slides.forEach(function(slide, slideIndex){
        slide.classList.toggle('is-active', slideIndex === 0);
      });
      dots.forEach(function(dot, dotIndex){
        const isActive = dotIndex === 0;
        dot.classList.toggle('is-active', isActive);
        dot.setAttribute('aria-current', isActive ? 'true' : 'false');
      });
      return;
    }

    let current = slides.findIndex(function(slide){
      return slide.classList.contains('is-active');
    });
    let timer = 0;
    if(current < 0) current = 0;

    function showSlide(index){
      current = (index + slides.length) % slides.length;
      loadSlideImage(slides[current]);
      slides.forEach(function(slide, slideIndex){
        slide.classList.toggle('is-active', slideIndex === current);
      });
      dots.forEach(function(dot, dotIndex){
        const isActive = dotIndex === current;
        dot.classList.toggle('is-active', isActive);
        dot.setAttribute('aria-current', isActive ? 'true' : 'false');
      });
    }

    function start(){
      window.clearInterval(timer);
      timer = window.setInterval(function(){
        if(document.hidden) return;
        showSlide(current + 1);
      }, 5200);
    }

    dots.forEach(function(dot){
      dot.addEventListener('click', function(){
        const index = Number(dot.dataset.heroSlide || 0);
        showSlide(index);
        start();
      });
    });

    showSlide(current);
    start();
  }

  if(document.readyState === 'loading'){
    document.addEventListener('DOMContentLoaded', initHeroSlider);
  } else {
    initHeroSlider();
  }
})();

/* ========== CATALOG FILTER ========== */
(function(){
  const filters = document.getElementById('catalogFilters');
  const grid = document.getElementById('catalogGrid');
  if(!filters || !grid) return;

  const cards = grid.querySelectorAll('.catalog-card');

  filters.addEventListener('click', function(e){
    const btn = e.target.closest('.catalog-filter');
    if(!btn) return;

    filters.querySelectorAll('.catalog-filter').forEach(b => b.classList.remove('is-active'));
    btn.classList.add('is-active');

    const filter = btn.dataset.filter;

    cards.forEach(function(card){
      if(filter === 'all'){
        card.style.display = '';
        return;
      }
      const cats = (card.dataset.category || '').split(' ');
      if(cats.indexOf(filter) !== -1){
        card.style.display = '';
      } else {
        card.style.display = 'none';
      }
    });
  });
})();

(function(){
  const modal = document.getElementById('routeMapModal');
  if(!modal) return;

  const iframe = modal.querySelector('[data-route-map-iframe]');
  let mapSrc = '';
  let scrollY = 0;

  function openRouteMap(src){
    if(!src) return;
    mapSrc = src;
    if(iframe){
      iframe.src = mapSrc;
    }
    scrollY = window.scrollY;
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    modal.querySelector('.route-map-modal-close')?.focus();
  }

  function closeRouteMap(){
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    window.scrollTo(0, scrollY);
  }

  document.addEventListener('click', function(e){
    const btn = e.target.closest('[data-open-route-map]');
    if(!btn) return;
    e.preventDefault();
    e.stopPropagation();
    openRouteMap(btn.getAttribute('data-map-src') || btn.dataset.mapSrc || mapSrc);
  }, true);

  modal.querySelectorAll('[data-route-map-close]').forEach(function(el){
    el.addEventListener('click', closeRouteMap);
  });

  document.addEventListener('keydown', function(event){
    if(event.key === 'Escape' && modal.classList.contains('is-open')){
      closeRouteMap();
    }
  });
})();

(function(){
  const bar = document.getElementById('homeStickyBar');
  const homeFab = document.getElementById('homeBookingFab');
  const hero = document.querySelector('.hero');
  const floatStack = document.getElementById('bottomFloatStack');
  const bookingRoot = document.getElementById('bookingSection');
  if (!hero || (!bar && !homeFab)) return;

  const mobileMq = window.matchMedia('(max-width: 760px)');
  let bookingInView = false;

  function updateFloatCta() {
    const heroBottom = hero.getBoundingClientRect().bottom;
    const stickyVisible = mobileMq.matches && heroBottom < -80;

    if (bar) {
      bar.classList.toggle('is-visible', stickyVisible);
      bar.setAttribute('aria-hidden', String(!stickyVisible));
    }
    document.body.classList.toggle('is-sticky-cta-visible', stickyVisible);

    if (floatStack) {
      floatStack.classList.toggle('sticky-pushed', stickyVisible);
    }

    if (homeFab) {
      homeFab.hidden = !(mobileMq.matches && !stickyVisible && !bookingInView);
    }
  }

  window.addEventListener('scroll', updateFloatCta, { passive: true });
  mobileMq.addEventListener('change', updateFloatCta);

  if (bookingRoot && 'IntersectionObserver' in window) {
    new IntersectionObserver(function(entries) {
      bookingInView = Boolean(entries[0]?.isIntersecting);
      updateFloatCta();
    }, { threshold: 0.12 }).observe(bookingRoot);
  }

  updateFloatCta();
})();

(function(){
  const footer = document.querySelector('body:not(.seo-page) > footer');
  if (!footer || !('IntersectionObserver' in window)) return;

  const observer = new IntersectionObserver(function(entries){
    const isVisible = entries.some(function(entry){
      return entry.isIntersecting;
    });
    document.body.classList.toggle('is-footer-visible', isVisible);
  }, { threshold: 0.08 });

  observer.observe(footer);
})();
