import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Dashboard from './pages/Dashboard';
import Prediksi from './pages/Prediksi';
import Perbandingan from './pages/Perbandingan';
import Peta from './pages/Peta';
import Navbar from './components/Navbar';
import Admin from './pages/Admin';

function App() {
  return (
    <BrowserRouter>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[1200] focus:px-4 focus:py-2.5 focus:rounded-lg focus:bg-[#046161] focus:text-white focus:text-sm focus:font-bold"
      >
        Lewati ke konten utama
      </a>
      <Navbar />
      <main id="main-content">
        <Routes>
          <Route path="/admin" element={<Admin />} />
          <Route path="/" element={<Dashboard />} />
          <Route path="/prediksi" element={<Prediksi />} />
          <Route path="/perbandingan" element={<Perbandingan />} />
          <Route path="/peta" element={<Peta />} />
        </Routes>
      </main>
    </BrowserRouter>
  );
}

export default App;
