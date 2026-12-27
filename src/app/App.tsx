// App.tsx

import { BrowserRouter, Routes, Route } from 'react-router-dom';
import '../index.css';

import { AuthProvider } from '../context/AuthProvider';
import Home from '../pages/Home';
import About from '../pages/About';
import Navbar from '../components/Navbar';
import AuthPage from '../pages/AuthPage';

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Navbar />
        <main>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/about" element={<About />} />
            <Route path="/services" element={<h1 className="page">Services Page</h1>} />
            <Route path="/contact" element={<h1 className="page">Contact Page</h1>} />
            <Route path="/auth" element={<AuthPage />} />
            <Route path="*" element={<h1 className="page">Page not found</h1>} />
          </Routes>
        </main>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
