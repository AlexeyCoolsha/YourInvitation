import cover from '../assets/images/cover.webp';
import intro from '../assets/images/intro.webp';
import restaurant from '../assets/images/restaurant.webp';
import music from '../assets/audio/music.mp3';

const section = (id, type, data) => ({ id, type, enabled: true, variant: 'default', data });

const demoInvitation = {
  version: 1,
  id: 'wedding-invite-demo',
  templateId: 'wedding-invite',
  event: {
    title: 'Валерия и Александр', type: 'wedding',
    startsAt: '2027-06-13T15:00:00+03:00', timeZone: 'Europe/Moscow', locale: 'ru-RU',
    participants: [{ id: 'bride', name: 'Валерия' }, { id: 'groom', name: 'Александр' }],
  },
  music: { src: music, playLabel: 'Включить музыку', pauseLabel: 'Выключить музыку' },
  sections: [
    section('cover', 'cover', { image: cover, imageAlt: 'Валерия и Александр', introImage: intro, openLabel: 'Открыть пригласительное' }),
    section('introduction', 'introduction', { title: 'Дорогие родные и друзья,', text: 'приглашаем вас разделить с нами день, с которого начинается наша семья' }),
    section('calendar', 'calendar', {}),
    section('location', 'location', { title: 'Локация', name: 'Shale Alpine House', address: 'г. Бахчисарай, с. Новоульяновка', image: restaurant, mapLabel: 'Открыть карту', mapUrl: 'https://yandex.ru/navi/org/shale_alpine_house/4892704436' }),
    section('timeline', 'timeline', { title: 'Как пройдет наш день', items: [
      { id: 'guests', time: '15:00', title: 'Сбор гостей', text: 'С нетерпением ждём встречи с вами' },
      { id: 'welcome', time: '15:30', title: 'Welcome — фуршет', text: 'Игристое, легкая атмосфера и время для общения' },
      { id: 'ceremony', time: '16:30', title: 'Торжественная церемония', text: 'Тот самый особенный момент' },
      { id: 'banquet', time: '17:30', title: 'Банкет', text: 'Праздничный ужин и теплый вечер вместе' },
      { id: 'final', time: '23:30', title: 'Финал программы', text: 'Завершение основной части праздника' },
      { id: 'party', time: '23:30–01:00', title: 'After Party', text: 'Для тех, кто захочет продолжить этот вечер' },
    ] }),
    section('dress-code', 'dress-code', { title: 'Дресс код', text: 'Будем благодарны, если в своих образах вы поддержите палитру нашего вечера — от светло-бежевого до темно-коричневого', colors: [
      { value: '#f1d7d0', label: 'Светло-бежевый' }, { value: '#a6806b', label: 'Карамельный' }, { value: '#75584a', label: 'Коричневый' }, { value: '#402c25', label: 'Темно-коричневый' },
    ] }),
    section('attendance', 'attendance', { title: 'Анкета гостя', text: 'Будем благодарны, если вы заполните анкету ниже до 15 апреля 2027 года. Это поможет нам лучше подготовиться к празднику.', demoNotice: 'Демонстрационный режим: данные не отправляются и не сохраняются.', submitLabel: 'Отправить', fields: [
      { id: 'attendance', type: 'radio', label: 'Ваше присутствие на торжестве?', required: true, options: [{ value: 'yes', label: 'Да, с удовольствием приду!' }, { value: 'no', label: 'К сожалению, не смогу присутствовать.' }] },
      { id: 'name', type: 'text', label: 'Ваше имя и фамилия', placeholder: 'Иван Петров', required: true, minLength: 2, maxLength: 200 },
      { id: 'drinks', type: 'checkbox', label: 'Что предпочитаете из напитков?', options: ['Вино', 'Шампанское', 'Водка', 'Виски', 'Коньяк', 'Безалкогольные напитки'].map(value => ({ value, label: value })) },
    ] }),
    section('wishes', 'wishes', { title: 'Несколько просьб', items: [
      { id: 'tradition', title: 'Традиция «Горько!»', text: 'Мы решили отказаться от этой традиции и будем рады вашим тёплым словам, улыбкам и объятиям.' },
      { id: 'flowers', title: 'Цветы', text: 'К сожалению, насладиться красотой подаренных букетов долго не получится, поэтому вместо цветов будем рады бутылочке вашего любимого напитка для нашего семейного бара.\n\nМы подготовим специальные бирочки, на которых вы сможете написать пожелание или повод, когда нам стоит открыть эту бутылку.' },
    ] }),
    section('countdown', 'countdown', { title: 'До нашей свадьбы', label: 'ОСТАЛОСЬ:', labels: { days: 'дней', hours: 'часов', minutes: 'минут', seconds: 'секунд' } }),
  ],
};

export { demoInvitation };
export default demoInvitation;
