import './App.css';
import { Routes, Route } from 'react-router';

import Header from '../widgets/Header/Header';
import PageTitle from '../shared/lib/page-title/PageTitle';
import Container from '../shared/ui/Container/Container';

import HomePage from '../pages/home/ui/HomePage';
import TemplatesPage from '../pages/templates/ui/TemplatesPage';
import AboutPage from '../pages/about/ui/AboutPage';
import ContactsPage from '../pages/contacts/ui/ContactsPage';

function App() {
  return (
    <>
      <Container>
        <Header />
        <PageTitle />
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/templates" element={<TemplatesPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/contacts" element={<ContactsPage />} />
        </Routes>
      </Container>
    </>
  );
}

export default App;
