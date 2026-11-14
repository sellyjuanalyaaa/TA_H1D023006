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
      <Navbar />
      <Routes>
        <Route path="/admin" element={<Admin />} />
        <Route path="/" element={<Dashboard />} />
        <Route path="/prediksi" element={<Prediksi />} />
        <Route path="/perbandingan" element={<Perbandingan />} />
        <Route path="/peta" element={<Peta />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;