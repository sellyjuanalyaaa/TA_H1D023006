import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard' },
  { to: '/prediksi', label: 'Prediksi' },
  { to: '/perbandingan', label: 'Perbandingan' },
  { to: '/peta', label: 'Peta' },
];

function Navbar() {
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <nav
      aria-label="Navigasi utama"
      className="sticky top-0 z-[1100] bg-white border-b border-[#046161]/15"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <Link to="/" className="flex items-center gap-3 group">
            <span className="w-1.5 h-9 rounded-full bg-[#046161]" aria-hidden="true" />
            <div className="leading-tight">
              <div className="text-sm sm:text-base font-extrabold tracking-tight text-[#046161]">
                Prediksi Penduduk Cilacap
              </div>
              <div className="text-xs font-medium text-slate-600 hidden sm:block">
                Portal Data Demografi &amp; Peramalan Wilayah
              </div>
            </div>
          </Link>

          <div className="hidden md:flex items-center gap-1.5">
            {NAV_ITEMS.map(({ to, label }) => {
              const active = pathname === to;
              return (
                <Link
                  key={to}
                  to={to}
                  aria-current={active ? 'page' : undefined}
                  className={`inline-flex items-center px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
                    active
                      ? 'bg-[#046161] text-white'
                      : 'text-slate-700 hover:text-[#046161] hover:bg-[#046161]/8'
                  }`}
                >
                  {label}
                </Link>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-label={menuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
            className="md:hidden inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 rounded-xl text-sm font-bold text-[#046161] border border-[#046161]/25 hover:bg-[#046161]/10 transition-colors"
          >
            {menuOpen ? (
              <>
                <X className="w-4 h-4" aria-hidden="true" />
                <span>Tutup</span>
              </>
            ) : (
              <>
                <Menu className="w-4 h-4" aria-hidden="true" />
                <span>Menu</span>
              </>
            )}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="md:hidden border-t border-[#046161]/10 bg-white px-4 py-3 space-y-1.5 shadow-sm">
          {NAV_ITEMS.map(({ to, label }) => {
            const active = pathname === to;
            return (
              <Link
                key={to}
                to={to}
                aria-current={active ? 'page' : undefined}
                onClick={() => setMenuOpen(false)}
                className={`flex items-center min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                  active
                    ? 'bg-[#046161] text-white'
                    : 'text-slate-700 hover:bg-[#046161]/8 hover:text-[#046161]'
                }`}
              >
                {label}
              </Link>
            );
          })}
        </div>
      )}
    </nav>
  );
}

export default Navbar;
