import ContactOverview from './ContactOverview/ContactOverview';
import OrderGuide from './OrderGuide/OrderGuide';
import OrderRequest from '@/widgets/OrderRequest';

function ContactsPage() {
  return (
    <main>
      <ContactOverview />
      <OrderGuide />
      <OrderRequest />
    </main>
  );
}

export default ContactsPage;
