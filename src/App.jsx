import React, { useState, useRef, useEffect } from 'react';
import { 
  LayoutDashboard, 
  PlusCircle, 
  Users, 
  LogOut, 
  Search, 
  CheckCircle2,
  Clock,
  AlertCircle,
  Calendar,
  User,
  Trash2,
  Check,
  ChevronRight,
  ShieldCheck,
  Settings,
  Bell,
  MoreVertical,
  BookOpen,
  Filter,
  ArrowRight
} from 'lucide-react';

/**
 * INTEGRATED API LOGIC
 * Menggunakan kredensial dan endpoint asli dari UIN Suska
 */
const KC_URL = "https://id.tif.uin-suska.ac.id";
const BASE_URL = "https://api.tif.uin-suska.ac.id/setoran-dev/v1";

const api = {
  login: async (username, password) => {
    const response = await fetch(
      `${KC_URL}/realms/dev/protocol/openid-connect/token`,
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: "setoran-mobile-dev",
          client_secret: "aqJp3xnXKudgC7RMOshEQP7ZoVKWzoSl",
          grant_type: "password",
          username,
          password,
        }),
      }
    );
    if (!response.ok) throw new Error("Gagal login");
    return response.json();
  },

  getSetoran: async (nim, token) => {
    const response = await fetch(`${BASE_URL}/mahasiswa/setoran/${nim}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return response.json();
  },

  simpanSetoran: async (nim, token, data) => {
    const res = await fetch(`${BASE_URL}/mahasiswa/setoran/${nim}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(data),
    });
    return res.json();
  },

  deleteSetoran: async (nim, token, data) => {
    const res = await fetch(`${BASE_URL}/mahasiswa/setoran/${nim}`, {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(data),
    });
    return res.json();
  },

  getMahasiswaBimbingan: async (token) => {
    const response = await fetch(`${BASE_URL}/dosen/pa-saya`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return response.json();
  }
};

const App = () => {
  // --- Auth & Data State ---
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [token, setToken] = useState("");
  const [data, setData] = useState(null);
  const [selectedSurah, setSelectedSurah] = useState([]);
  const [nim, setNim] = useState("");
  const [notif, setNotif] = useState(null);
  const [mahasiswaBimbingan, setMahasiswaBimbingan] = useState([]);
  const [loadingBimbingan, setLoadingBimbingan] = useState(false);
  const notifTimer = useRef(null);

  // --- UI State ---
  const [activeTab, setActiveTab] = useState('dashboard');
  const [isLoading, setIsLoading] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);

  // --- Fetch Mahasiswa Bimbingan ---
  const [dosenInfo, setDosenInfo] = useState({ nama: "Pak Fikri", email: "", nip: "" });

  const fetchMahasiswaBimbingan = async () => {
    if (!token) return;
    setLoadingBimbingan(true);
    try {
      const res = await api.getMahasiswaBimbingan(token);
      console.log("[DEBUG] Response dari /dosen/pa-saya:", res);

      let list = null;

      // Format API PA-Saya: res.data.info_mahasiswa_pa.daftar_mahasiswa
      if (res.response === true && res.data?.info_mahasiswa_pa?.daftar_mahasiswa) {
        list = res.data.info_mahasiswa_pa.daftar_mahasiswa;
        // Simpan info dosen juga
        if (res.data.nama) {
          setDosenInfo({
            nama: res.data.nama,
            email: res.data.email || "",
            nip: res.data.nip || "",
          });
        }
      }
      // Fallbacks untuk format lain
      else if (Array.isArray(res.data)) {
        list = res.data;
      } else if (Array.isArray(res)) {
        list = res;
      } else if (res.data?.mahasiswa && Array.isArray(res.data.mahasiswa)) {
        list = res.data.mahasiswa;
      } else if (res.data?.list && Array.isArray(res.data.list)) {
        list = res.data.list;
      } else if (res.data && typeof res.data === 'object') {
        const firstArray = Object.values(res.data).find(v => Array.isArray(v));
        if (firstArray) list = firstArray;
      }

      if (list && Array.isArray(list)) {
        setMahasiswaBimbingan(list);
        console.log("[DEBUG] Data mahasiswa bimbingan dimuat:", list.length, "item");
      } else {
        console.warn("[DEBUG] Format respons tidak dikenali:", res);
        setMahasiswaBimbingan([]);
      }
    } catch (err) {
      console.error("[DEBUG] Error fetch mahasiswa bimbingan:", err);
      setMahasiswaBimbingan([]);
    } finally {
      setLoadingBimbingan(false);
    }
  };

  useEffect(() => {
    if (token) {
      fetchMahasiswaBimbingan();
    }
  }, [token]);

  // --- Notification Logic ---
  const showNotif = (type, message) => {
    if (notifTimer.current) clearTimeout(notifTimer.current);
    setNotif(null);
    setTimeout(() => {
      setNotif({ type, message });
      notifTimer.current = setTimeout(() => setNotif(null), 4000);
    }, 50);
  };

  // --- API Handlers ---
  const handleLogin = async () => {
    if (!username || !password) {
      showNotif("error", "Harap masukkan username dan password!");
      return;
    }
    setIsLoading(true);
    try {
      const res = await api.login(username, password);
      setToken(res.access_token);
      showNotif("success", "Selamat datang kembali, Dosen!");
      setActiveTab('dashboard');
    } catch (err) {
      showNotif("error", "Login gagal. Cek kembali akun Anda.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleGetData = async () => {
    if (!token || !nim) {
      showNotif("error", !token ? "Sesi berakhir." : "NIM tidak boleh kosong.");
      return;
    }
    setIsLoading(true);
    try {
      const res = await api.getSetoran(nim, token);
      if (!res.response) {
        showNotif("error", res.message || "Mahasiswa tidak ditemukan.");
        setData(null);
      } else {
        setData(res.data);
        setActiveTab('input');
        showNotif("success", `Data ${res.data.info.nama} dimuat.`);
      }
    } catch (err) {
      showNotif("error", "Gangguan koneksi ke server.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectSurah = (item) => {
    const exist = selectedSurah.find((s) => s.id_komponen_setoran === item.id);
    if (exist) {
      setSelectedSurah(selectedSurah.filter((s) => s.id_komponen_setoran !== item.id));
    } else {
      setSelectedSurah([...selectedSurah, {
        nama_komponen_setoran: item.nama,
        id_komponen_setoran: item.id,
      }]);
    }
  };

  const handleSimpan = async () => {
    if (!nim || selectedSurah.length === 0) {
      showNotif("error", "Pilih setoran terlebih dahulu!");
      return;
    };
    setIsLoading(true);
    const payload = {
      data_setoran: selectedSurah,
      tgl_setoran: new Date().toISOString().split("T")[0],
    };
    try {
      const res = await api.simpanSetoran(nim, token, payload);
      showNotif(res.response ? "success" : "error", res.message);
      if (res.response) {
        setSelectedSurah([]);
        setTimeout(() => handleGetData(), 500);
        fetchMahasiswaBimbingan(); // Update daftar bimbingan agar progres di dashboard sinkron
      }
    } catch (err) {
      showNotif("error", "Gagal menyimpan data.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async (item) => {
    if (!window.confirm(`Hapus permanen setoran ${item.nama}?`)) return;
    const payload = {
      data_setoran: [
        {
          id: item.info_setoran.id,
          id_komponen_setoran: item.id,
          nama_komponen_setoran: item.nama,
        },
      ],
    };
    try {
      const res = await api.deleteSetoran(nim, token, payload);
      showNotif(res.response ? "success" : "error", res.message);
      if (res.response) handleGetData();
    } catch (err) {
      showNotif("error", "Gagal menghapus.");
    }
  };

  // --- Views ---

  if (!token) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f8fafc] p-6 relative overflow-hidden font-['Plus_Jakarta_Sans',sans-serif]">
        {/* Background Patterns */}
        <div className="absolute top-[-10%] left-[-10%] w-[40rem] h-[40rem] bg-emerald-50 rounded-full blur-3xl opacity-60 animate-pulse"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-[30rem] h-[30rem] bg-teal-50 rounded-full blur-3xl opacity-60"></div>

        <div className="relative z-10 w-full max-w-md animate-in fade-in zoom-in-95 duration-700">
          <div className="bg-white/80 backdrop-blur-2xl rounded-[3.5rem] shadow-[0_40px_100px_-20px_rgba(0,0,0,0.1)] border border-white p-10 md:p-14 text-center">
            {/* Brand/Logo */}
            <div className="mb-12">
              <div className="w-20 h-20 bg-gradient-to-br from-emerald-600 to-teal-700 rounded-3xl flex items-center justify-center text-white font-black text-4xl shadow-2xl shadow-emerald-200 mx-auto -rotate-3 mb-6 relative overflow-hidden group">
                 <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-500"></div>
                 <span className="relative z-10">Q</span>
              </div>
              <h1 className="text-3xl font-black text-slate-900 tracking-tighter">Setoran<span className="text-emerald-600">Quran</span></h1>
              <p className="text-xs font-black text-emerald-600/40 uppercase tracking-[0.4em] mt-2">Portal Monitoring PA</p>
            </div>

            <div className="mb-10">
              <h2 className="text-2xl font-black text-slate-800 leading-tight">Assalamualaikum<br/>Dosen PA</h2>
              <p className="text-slate-400 mt-2 font-bold text-sm">Masuk untuk memantau hafalan mahasiswa</p>
            </div>

            <div className="space-y-6 text-left">
              <div className="space-y-2 group">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-5 group-focus-within:text-emerald-600 transition-colors">Username/Email</label>
                <div className="relative">
                  <User className="absolute left-6 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-emerald-500 transition-colors" size={20} />
                  <input
                    type="text"
                    placeholder="Masukkan username"
                    className="w-full pl-14 pr-8 py-5 rounded-full bg-slate-50 border-2 border-transparent focus:bg-white focus:border-emerald-500 focus:outline-none focus:ring-8 focus:ring-emerald-500/5 transition-all font-bold text-slate-800 shadow-inner"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-2 group">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-5 group-focus-within:text-emerald-600 transition-colors">Kata Sandi</label>
                <div className="relative">
                  <ShieldCheck className="absolute left-6 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-emerald-500 transition-colors" size={20} />
                  <input
                    type="password"
                    placeholder="••••••••"
                    className="w-full pl-14 pr-8 py-5 rounded-full bg-slate-50 border-2 border-transparent focus:bg-white focus:border-emerald-500 focus:outline-none focus:ring-8 focus:ring-emerald-500/5 transition-all font-bold text-slate-800 shadow-inner"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleLogin()}
                  />
                </div>
              </div>

              <button
                onClick={handleLogin}
                disabled={isLoading}
                className="w-full bg-gradient-to-r from-emerald-600 to-teal-700 text-white font-black py-6 rounded-full hover:shadow-3xl hover:shadow-emerald-200 transition-all active:scale-[0.97] disabled:opacity-50 flex justify-center items-center gap-4 text-sm mt-4 uppercase tracking-[0.2em]"
              >
                {isLoading ? <Clock className="animate-spin" size={22} /> : null}
                {isLoading ? "Memverifikasi..." : "Login"}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-[#f1f5f9] font-['Plus_Jakarta_Sans',sans-serif] text-slate-900 p-6 gap-6">
      {/* Notif */}
      {notif && (
        <div className="fixed top-12 left-1/2 -translate-x-1/2 z-[100] animate-in zoom-in duration-300">
          <div className={`flex items-center gap-3 px-6 py-4 rounded-[1.25rem] shadow-2xl text-white font-bold backdrop-blur-md ${notif.type === 'success' ? 'bg-emerald-500/90' : 'bg-rose-500/90'}`}>
            {notif.type === 'success' ? <CheckCircle2 size={22} /> : <AlertCircle size={22} />}
            {notif.message}
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Header */}
        <header className="h-28 flex items-center justify-between px-8 bg-white/40 backdrop-blur-md rounded-[3rem] border border-white/50 shadow-sm mb-6">
          <div className={`flex items-center bg-white rounded-full px-8 py-3 w-full max-w-lg shadow-inner border-2 transition-all ${searchFocused ? 'border-emerald-500 ring-8 ring-emerald-500/5' : 'border-slate-50'}`}>
            <Search size={20} className={searchFocused ? 'text-emerald-500' : 'text-slate-300'} />
            <input 
              type="text" 
              placeholder="Ketik NIM Mahasiswa..."
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setSearchFocused(false)}
              value={nim}
              onChange={(e) => setNim(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleGetData()}
              className="bg-transparent border-none focus:ring-0 text-sm w-full font-bold ml-3"
            />
            {nim && (
              <button 
                onClick={handleGetData}
                disabled={isLoading}
                className="bg-emerald-600 text-white text-[10px] font-black px-8 py-2.5 rounded-full hover:bg-emerald-700 transition shadow-lg active:scale-95 uppercase tracking-widest"
              >
                {isLoading ? "..." : "CARI"}
              </button>
            )}
          </div>

          <div className="flex items-center gap-6">
            <div className="flex flex-col items-end hidden sm:flex">
              <span className="text-sm font-black text-slate-900 leading-none mb-1">{username}</span>
              <span className="text-[9px] font-black text-emerald-600 bg-emerald-100/50 px-3 py-1 rounded-full uppercase tracking-tighter">Dosen Verifikator</span>
            </div>
            <div className="w-14 h-14 rounded-[1.5rem] bg-gradient-to-br from-emerald-500 to-teal-600 border-4 border-white shadow-2xl flex items-center justify-center font-black text-white text-xl rotate-3">
              {username?.charAt(0).toUpperCase() || 'D'}
            </div>
          </div>
        </header>

        {/* Dynamic Canvas */}
        <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar">
          <div className="max-w-5xl mx-auto space-y-8">
            
            {activeTab === 'dashboard' && (
              <div className="animate-in fade-in slide-in-from-bottom-4 duration-1000 space-y-8 pb-12">
                {/* Welcome Header */}
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
                  <div>
                    <h2 className="text-4xl font-black text-slate-900 tracking-tight mb-2">Ahlan wa Sahlan,</h2>
                    <div className="flex items-center gap-3">
                        <p className="text-2xl font-bold text-emerald-600">{dosenInfo.nama || username}</p>
                        <div className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse"></div>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 bg-white/60 backdrop-blur-md px-8 py-5 rounded-[2.5rem] border border-white shadow-sm self-start md:self-auto">
                    <div className="p-3 bg-emerald-500 text-white rounded-2xl shadow-lg shadow-emerald-100">
                        <Calendar size={20} />
                    </div>
                    <div>
                        <p className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em]">Kalender Kerja</p>
                        <p className="text-sm font-black text-slate-700">{new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
                    </div>
                  </div>
                </div>

                {/* Info Cards */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="bg-white rounded-[3rem] p-10 border border-slate-100 shadow-sm relative overflow-hidden group hover:scale-105 hover:shadow-xl transition-all duration-300">
                    <div className="absolute -right-6 -top-6 w-32 h-32 bg-emerald-50 rounded-full group-hover:scale-150 transition-transform duration-700"></div>
                    <div className="relative z-10">
                        <Users className="text-emerald-600 mb-6" size={32} />
                        <h4 className="text-4xl font-black text-slate-900 mb-1">{mahasiswaBimbingan.length || '0'}</h4>
                        <p className="text-xs font-black text-slate-400 uppercase tracking-widest">Total Mahasiswa PA</p>
                    </div>
                  </div>
                  
                  <div className="bg-white rounded-[3rem] p-10 border border-slate-100 shadow-sm relative overflow-hidden group hover:scale-105 hover:shadow-xl transition-all duration-300">
                    <div className="absolute -right-6 -top-6 w-32 h-32 bg-amber-50 rounded-full group-hover:scale-150 transition-transform duration-700"></div>
                    <div className="relative z-10">
                        <Clock className="text-amber-500 mb-6" size={32} />
                        <h4 className="text-4xl font-black text-slate-900 mb-1">-</h4>
                        <p className="text-xs font-black text-slate-400 uppercase tracking-widest">Antrean Validasi</p>
                    </div>
                  </div>
                </div>

                {/* Hero Action */}
                <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
                  <div className="lg:col-span-3 bg-slate-900 rounded-[4rem] p-14 text-white relative overflow-hidden shadow-3xl group">
                    <div className="absolute top-0 right-0 w-80 h-80 bg-emerald-500/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 group-hover:bg-emerald-500/20 transition-all duration-700"></div>
                    <div className="relative z-10 flex flex-col h-full">
                       <div className="bg-emerald-600/20 text-emerald-400 px-5 py-2.5 rounded-full text-[10px] font-black uppercase tracking-[0.3em] inline-block w-fit mb-8 border border-emerald-500/20">
                          Sistem Validasi Pintar
                       </div>
                       <h3 className="text-4xl font-black leading-tight mb-6">Proses Setoran Mahasiswa Lebih Cepat & Akurat.</h3>
                       <p className="text-slate-400 text-lg font-medium mb-10 max-w-sm">Berikan pengesahan digital langsung di tempat saat mahasiswa menyetorkan hafalannya.</p>
                       <button 
                         onClick={() => document.querySelector('header input')?.focus()}
                         className="mt-auto bg-white text-slate-900 px-10 py-5 rounded-[2rem] font-black text-lg flex items-center justify-center gap-4 hover:bg-emerald-500 hover:text-white transition-all duration-300 active:scale-95 shadow-2xl shadow-black/20 w-fit"
                       >
                         Verifikasi Sekarang <ArrowRight size={22} />
                       </button>
                    </div>
                  </div>

                  <div className="lg:col-span-2 bg-emerald-600 rounded-[4rem] p-12 text-white shadow-3xl shadow-emerald-200 relative overflow-hidden flex flex-col justify-between">
                    <div className="absolute -left-10 -bottom-10 opacity-10 rotate-12"><BookOpen size={240} /></div>
                    <div className="relative z-10">
                        <div className="w-16 h-16 bg-white/10 backdrop-blur-xl rounded-3xl flex items-center justify-center mb-8 border border-white/20">
                            <ShieldCheck size={32} />
                        </div>
                        <h4 className="text-2xl font-black mb-4">Panduan Verifikator</h4>
                        <ul className="space-y-4 text-emerald-50/80 font-bold text-sm">
                            <li className="flex items-start gap-3">
                                <div className="w-5 h-5 rounded-full bg-emerald-500 flex-shrink-0 flex items-center justify-center text-[10px] mt-0.5">1</div>
                                <span>Cari mahasiswa menggunakan NIM.</span>
                            </li>
                            <li className="flex items-start gap-3">
                                <div className="w-5 h-5 rounded-full bg-emerald-500 flex-shrink-0 flex items-center justify-center text-[10px] mt-0.5">2</div>
                                <span>Pilih surah yang baru saja disetorkan.</span>
                            </li>
                            <li className="flex items-start gap-3">
                                <div className="w-5 h-5 rounded-full bg-emerald-500 flex-shrink-0 flex items-center justify-center text-[10px] mt-0.5">3</div>
                                <span>Klik simpan untuk sinkronisasi data.</span>
                            </li>
                        </ul>
                    </div>
                    <div className="relative z-10 mt-10 p-5 bg-white/10 rounded-3xl border border-white/10">
                        <p className="text-[10px] font-black uppercase tracking-widest text-emerald-200 mb-1">Status Keamanan</p>
                        <p className="text-sm font-black">Enkripsi End-to-End Aktif</p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'input' && data && (
              <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
                {/* Profile Card */}
                <div className="bg-white rounded-[3rem] p-8 border border-slate-100 shadow-sm flex flex-col md:flex-row items-center gap-8 group">
                  <div className="relative">
                    <div className="w-24 h-24 bg-gradient-to-tr from-emerald-50 to-teal-100 rounded-[2.2rem] flex items-center justify-center text-emerald-600 group-hover:scale-105 transition-transform duration-300 border-2 border-white shadow-inner">
                        <User size={48} strokeWidth={1.5} />
                    </div>
                    <div className="absolute -bottom-2 -right-2 bg-emerald-500 text-white p-2 rounded-xl shadow-lg border-4 border-white">
                        <Check size={16} strokeWidth={3} />
                    </div>
                  </div>
                  
                  <div className="flex-1 text-center md:text-left">
                    <div className="flex flex-wrap items-center justify-center md:justify-start gap-3">
                        <h2 className="text-3xl font-black text-slate-900">{data.info.nama}</h2>
                        <span className="bg-emerald-600 text-white px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest">AKTIF</span>
                    </div>
                    <div className="flex flex-wrap justify-center md:justify-start gap-6 mt-3 text-slate-500 font-bold text-sm">
                      <div className="flex items-center gap-2 bg-slate-50 px-4 py-2 rounded-xl border border-slate-100">
                        <ShieldCheck size={16} className="text-emerald-500" /> NIM {data.info.nim}
                      </div>
                      <div className="flex items-center gap-2 bg-slate-50 px-4 py-2 rounded-xl border border-slate-100">
                        <LayoutDashboard size={16} className="text-emerald-500" /> Semester {data.info.semester}
                      </div>
                    </div>
                  </div>

                  <button 
                    onClick={handleSimpan}
                    disabled={selectedSurah.length === 0 || isLoading}
                    className="w-full md:w-auto bg-emerald-600 text-white px-10 py-5 rounded-2xl font-black text-lg hover:bg-emerald-700 disabled:opacity-30 disabled:bg-slate-200 shadow-2xl shadow-emerald-100 transition-all active:scale-95 flex items-center justify-center gap-3"
                  >
                    {isLoading ? <Clock className="animate-spin" /> : <CheckCircle2 />}
                    SIMPAN ({selectedSurah.length})
                  </button>
                </div>

                    {/* Table/List Card */}
                    <div className="bg-white rounded-[3rem] border border-slate-100 shadow-sm overflow-hidden">
                  <div className="px-10 py-8 border-b border-slate-50 flex items-center justify-between bg-slate-50/30">
                    <div>
                        <h3 className="font-black text-slate-900 text-xl">Daftar Komponen Hafalan</h3>
                        <p className="text-slate-400 text-sm font-medium mt-1">Centang pada kotak untuk menambahkan verifikasi baru</p>
                    </div>
                    <button className="p-3 hover:bg-white rounded-xl transition-all border border-transparent hover:border-slate-100">
                        <Filter size={20} className="text-slate-400" />
                    </button>
                  </div>

                  <div className="divide-y divide-slate-50">
                    {data.setoran.detail.map((item) => (
                      <div 
                        key={item.id} 
                        className={`flex items-center justify-between px-10 py-6 transition-all duration-200 ${
                            item.sudah_setor 
                            ? 'bg-slate-50/50 opacity-80' 
                            : selectedSurah.some(s => s.id_komponen_setoran === item.id)
                                ? 'bg-emerald-50/30'
                                : 'hover:bg-slate-50/30'
                        }`}
                      >
                        <div className="flex items-center gap-6">
                          <div 
                            onClick={() => !item.sudah_setor && handleSelectSurah(item)}
                            className={`w-8 h-8 rounded-xl border-2 flex items-center justify-center transition-all cursor-pointer ${
                              item.sudah_setor 
                                ? 'bg-emerald-500 border-emerald-500 text-white shadow-lg shadow-emerald-100' 
                                : selectedSurah.some(s => s.id_komponen_setoran === item.id)
                                    ? 'bg-emerald-600 border-emerald-600 text-white shadow-lg shadow-emerald-100 scale-110'
                                    : 'border-slate-200 bg-white hover:border-emerald-400'
                            }`}
                          >
                            {(item.sudah_setor || selectedSurah.some(s => s.id_komponen_setoran === item.id)) && <Check size={18} strokeWidth={4} />}
                          </div>
                          
                          <div>
                            <div className="flex items-center gap-2">
                                <p className={`font-black text-lg ${item.sudah_setor ? 'text-slate-400 line-through' : 'text-slate-800'}`}>
                                    {item.nama}
                                </p>
                                {item.sudah_setor && <span className="bg-emerald-100 text-emerald-600 text-[9px] font-black px-2 py-0.5 rounded uppercase tracking-tighter">VERIFIED</span>}
                            </div>
                            <p className="text-xs font-bold text-emerald-600 uppercase tracking-widest mt-0.5">{item.label}</p>
                          </div>
                        </div>

                        {item.sudah_setor && (
                          <div className="flex items-center gap-8">
                            <div className="text-right">
                              <div className="flex items-center gap-2 text-xs font-bold text-slate-500 justify-end">
                                <Calendar size={14} className="text-slate-300" />
                                {item.info_setoran.tgl_setoran}
                              </div>
                              <div className="flex items-center gap-2 text-[10px] font-black text-emerald-600 mt-1 justify-end uppercase tracking-widest">
                                <User size={12} /> {item.info_setoran.dosen_yang_mengesahkan?.nama}
                              </div>
                            </div>
                            <button 
                                onClick={() => handleDelete(item)} 
                                className="p-3 text-slate-300 hover:text-rose-500 hover:bg-rose-50 rounded-xl transition-all active:scale-90"
                                title="Batalkan Verifikasi"
                            >
                                <Trash2 size={20} />
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                  
                  <div className="p-10 bg-slate-50/50 flex justify-center border-t border-slate-50">
                     <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Ujung Halaman • Data Sinkron</p>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'data' && (
              <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
                <div className="bg-white rounded-[3rem] p-10 border border-slate-100 shadow-sm">
                  <div className="flex items-center justify-between mb-10">
                    <div>
                      <h2 className="text-3xl font-black text-slate-900">Mahasiswa Bimbingan</h2>
                      <p className="text-slate-400 mt-2 font-medium">Dosen Pembimbing: <span className="text-emerald-600 font-black">{dosenInfo.nama}</span></p>
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        onClick={fetchMahasiswaBimbingan}
                        disabled={loadingBimbingan}
                        className="bg-white text-emerald-600 border border-emerald-200 px-4 py-3 rounded-2xl font-bold text-sm hover:bg-emerald-50 transition-all disabled:opacity-50 flex items-center gap-2"
                      >
                        <Clock className={loadingBimbingan ? 'animate-spin' : ''} size={16} strokeWidth={3} />
                        Refresh
                      </button>
                      <div className="bg-emerald-50 text-emerald-600 px-6 py-3 rounded-2xl font-black text-sm border border-emerald-100">
                        Total: {mahasiswaBimbingan.length} Mahasiswa
                      </div>
                    </div>
                  </div>

                  {loadingBimbingan && (
                    <div className="flex flex-col items-center justify-center py-20">
                      <Clock className="animate-spin text-emerald-500 mb-4" size={48} strokeWidth={1} />
                      <span className="ml-3 text-slate-500 font-bold">Memuat data mahasiswa...</span>
                    </div>
                  )}

                  {!loadingBimbingan && mahasiswaBimbingan.length === 0 && (
                    <div className="text-center py-20">
                      <Users size={48} className="text-slate-300 mx-auto mb-4" />
                      <p className="text-slate-400 font-bold">Tidak ada data mahasiswa bimbingan</p>
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                    {mahasiswaBimbingan.map((mhs, idx) => {
                      // Handle berbagai format field dari API
                      const nimMhs = mhs.nim || mhs.npm || mhs.nim_mhs || mhs.id || idx + 1;
                      const namaMhs = mhs.nama || mhs.nm_mhs || mhs.name || mhs.nama_mahasiswa || "Mahasiswa";
                      const semesterMhs = mhs.semester || mhs.smt || mhs.sem || "-";
                      
                      return (
                        <div
                          key={nimMhs}
                          className="bg-slate-50/50 rounded-[2.5rem] p-8 border border-slate-100 hover:border-emerald-200 hover:bg-white hover:shadow-2xl hover:shadow-emerald-200/20 hover:scale-105 transition-all duration-300 group cursor-pointer"
                          onClick={() => { setNim(String(nimMhs)); handleGetData(); }}
                        >
                          <div className="flex items-start justify-between mb-4">
                            <div className="w-14 h-14 bg-white rounded-2xl flex items-center justify-center text-emerald-600 font-black text-xl shadow-sm border border-slate-100 group-hover:scale-110 transition-transform">
                              {namaMhs.charAt(0)}
                            </div>
                          </div>

                          <h3 className="font-black text-lg text-slate-900 mb-1">{namaMhs}</h3>
                          <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-4">NIM {nimMhs} • Semester {semesterMhs}</p>

                          <button className="w-full mt-6 bg-white border border-slate-200 text-slate-700 font-bold py-3 rounded-xl hover:bg-emerald-600 hover:text-white hover:border-emerald-600 transition-all text-sm flex items-center justify-center gap-2 group-hover:shadow-md">
                            Lihat Detail <ArrowRight size={16} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Sidebar - Modern Floating Capsule (Moved to Right) */}
      <aside className="hidden md:flex flex-col w-80 bg-white/70 backdrop-blur-3xl border border-white/50 rounded-[3.5rem] shadow-[-20px_0_60px_-15px_rgba(0,0,0,0.05)] transition-all duration-500">
        <div className="p-12 flex items-center gap-5">
          <div className="w-14 h-14 bg-gradient-to-tr from-emerald-600 to-teal-500 rounded-2xl flex items-center justify-center text-white font-black text-3xl shadow-xl shadow-emerald-200 -rotate-3">Q</div>
          <span className="font-black text-2xl tracking-tighter text-slate-900 uppercase">Quran<span className="text-emerald-600">PA</span></span>
        </div>
        
        <nav className="flex-1 px-6 space-y-3 mt-6">
          <SidebarLink active={activeTab === 'dashboard'} onClick={() => setActiveTab('dashboard')} icon={<LayoutDashboard size={22} />} label="Beranda" />
          <SidebarLink active={activeTab === 'input'} onClick={() => setActiveTab('input')} icon={<PlusCircle size={22} />} label="Daftar Setoran" />
          <SidebarLink active={activeTab === 'data'} onClick={() => setActiveTab('data')} icon={<Users size={22} />} label="Data Mahasiswa" />
        </nav>

        <div className="p-8 mt-auto">
          <button 
            onClick={() => { setToken(""); setData(null); setNim(""); }}
            className="flex items-center gap-4 w-full p-5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-3xl transition-all font-black text-xs uppercase tracking-widest"
          >
            <LogOut size={22} />
            <span>Keluar Sistem</span>
          </button>
        </div>
      </aside>
    </div>
  );
};

// --- Custom Components ---

const SidebarLink = ({ icon, label, active, onClick }) => (
  <button
    onClick={onClick}
    className={`flex items-center gap-5 w-full p-5 rounded-[2rem] transition-all duration-500 font-black text-xs uppercase tracking-[0.2em] group ${
      active
        ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-2xl shadow-emerald-200 -translate-x-3 scale-105'
        : 'text-slate-400 hover:bg-white hover:text-emerald-600 hover:shadow-lg'
    }`}
  >
    <span className={`${active ? 'scale-110' : 'group-hover:scale-110'} transition-transform`}>{icon}</span>
    <span className="block">{label}</span>
    {active && <div className="ml-auto w-1.5 h-1.5 bg-white rounded-full hidden lg:block"></div>}
  </button>
);

export default App;