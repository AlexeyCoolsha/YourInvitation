import chooseTemplate from './assets/choose-template-desktop.svg?no-inline';
import chooseTemplateMobile from './assets/choose-template-mobile.svg?no-inline';
import addDetails from './assets/add-details-desktop.svg?no-inline';
import addDetailsMobile from './assets/add-details-mobile.svg?no-inline';
import receiveInvitation from './assets/receive-invitation-desktop.svg?no-inline';
import receiveInvitationMobile from './assets/receive-invitation-mobile.svg?no-inline';
import sendToGuests from './assets/send-to-guests-desktop.svg?no-inline';
import sendToGuestsMobile from './assets/send-to-guests-mobile.svg?no-inline';

// Keep the copy in one place; line breaks differ between the reference layouts.
export const invitationSteps = [
  {
    id: 'choose-template',
    title: 'Выберите шаблон',
    icon: { desktop: chooseTemplate, mobile: chooseTemplateMobile, kind: 'phone' },
    description: [
      ['Выберите оформление,', 'mobile'],
      ['которое', 'desktop'],
      ['передает', 'mobile'],
      ['настроение вашего', 'desktop'],
      ['события.'],
    ],
  },
  {
    id: 'add-details',
    title: 'Добавьте детали',
    icon: { desktop: addDetails, mobile: addDetailsMobile, kind: 'editor' },
    description: [
      ['Добавьте дату, место,', 'mobile'],
      ['программу,', 'desktop'],
      ['текст,', 'both'],
      ['фотографии и музыку.'],
    ],
  },
  {
    id: 'receive-invitation',
    title: 'Получите приглашение',
    icon: { desktop: receiveInvitation, mobile: receiveInvitationMobile, kind: 'heart' },
    description: [
      ['Готовое приглашение будет', 'both'],
      ['собрано в', 'both'],
      ['персональную страницу по', 'mobile'],
      ['ссылке.'],
    ],
  },
  {
    id: 'send-to-guests',
    title: 'Отправьте гостям',
    icon: { desktop: sendToGuests, mobile: sendToGuestsMobile, kind: 'plane' },
    description: [
      ['Поделитесь ссылкой с', 'mobile'],
      ['гостями и', 'desktop'],
      ['ожидайте', 'both'],
      ['обратную связь.'],
    ],
  },
];
