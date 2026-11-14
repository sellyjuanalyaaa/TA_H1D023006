import { Link } from 'react-router-dom';

function Navbar() {
  return (
    <nav style={{
      background: '#1e40af',
      padding: '12px 24px',
      display: 'flex',
      alignItems: 'center',
      gap: '24px'
    }}>
      <span style={{ color: 'white', fontWeight: 'bold', fontSize: '16px' }}>
        Prediksi Penduduk Cilacap
      </span>
      <Link to="/admin">Admin</Link>
      <Link to="/" style={{ color: '#bfdbfe', textDecoration: 'none' }}>Dashboard</Link>
      <Link to="/prediksi" style={{ color: '#bfdbfe', textDecoration: 'none' }}>Prediksi</Link>
      <Link to="/perbandingan" style={{ color: '#bfdbfe', textDecoration: 'none' }}>Perbandingan</Link>
      <Link to="/peta" style={{ color: '#bfdbfe', textDecoration: 'none' }}>Peta</Link>
    </nav>
  );
}

export default Navbar;