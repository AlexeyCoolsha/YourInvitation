import ContactOverview from '@/widgets/ContactOverview/ContactOverview';
import OrderGuide from '@/widgets/OrderGuide/OrderGuide';
import OrderRequest from '@/widgets/OrderRequest/OrderRequest';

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
