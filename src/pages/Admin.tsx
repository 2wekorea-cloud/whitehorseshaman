import React, { useState, useEffect } from 'react';
import {   
  collection, 
  query, 
  orderBy, 
  onSnapshot, 
  addDoc, 
  deleteDoc, 
  doc, 
  serverTimestamp, 
  updateDoc, 
  setDoc, 
  getDoc 
} from 'firebase/firestore';
import { db, loginWithGoogle, logout, auth, handleFirestoreError, OperationType } from '../lib/firebase';
import { User } from 'firebase/auth';

import { BlogPost, Notice, GalleryItem, AppConfig, InstagramPost } from '../types';
import { Link } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Image as ImageIcon, 
  MessageSquare, 
  Settings, 
  Trash2, 
  Plus, 
  LogOut, 
  Home as HomeIcon,
  Bell,
  ExternalLink,
  ChevronRight,
  Instagram,
  Loader2,
  Download,
  Rss,
  FileCode
} from 'lucide-react';
import { cn } from '../lib/utils';
import { motion } from 'motion/react';
import { downloadXmlFile, generateRssXml, generateSitemapXml } from '../lib/seoFeeds';

// Hardcoded admin email for bootstrapping
const ADMIN_EMAIL = '2wekorea@gmail.com';
const CUSTOM_ADMIN_ID = 'winkkorea';
const CUSTOM_ADMIN_PW = 'choi11213196';

export default function Admin({ user }: { user: User | null }) {
  const [isAdmin, setIsAdmin] = useState(false);
  const [isCustomAuthed, setIsCustomAuthed] = useState(() => {
    return sessionStorage.getItem('admin_custom_auth') === 'true';
  });
  const [loginForm, setLoginForm] = useState({ id: '', pw: '' });
  const [loginError, setLoginError] = useState('');

  const [activeTab, setActiveTab] = useState<'blog' | 'notice' | 'gallery' | 'config' | 'instagram' | 'seo'>('blog');
  const [isAuthLoading, setIsAuthLoading] = useState(false);
  const [authPopupError, setAuthPopupError] = useState('');
  const [seoSiteUrl, setSeoSiteUrl] = useState(() =>
    typeof window !== 'undefined' ? window.location.origin : ''
  );
  
  const [blogPosts, setBlogPosts] = useState<BlogPost[]>([]);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [gallery, setGallery] = useState<GalleryItem[]>([]);
  const [config, setConfig] = useState<Record<string, AppConfig>>({});
  const [instaPosts, setInstaPosts] = useState<InstagramPost[]>([]);

  // Form states
  const [newBlog, setNewBlog] = useState({ title: '', url: '' });
  const [newNotice, setNewNotice] = useState('');
  const [newGalleryUrl, setNewGalleryUrl] = useState('');
  const [newConfig, setNewConfig] = useState({ type: 'main_image' as 'main_image' | 'app_icon', imageUrl: '' });
  const [newInsta, setNewInsta] = useState({ title: '', url: '', imageUrl: '' });
  const [isDeleting, setIsDeleting] = useState<string | null>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>, setter: (url: string) => void) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    if (file.size > 1024 * 1024 * 1.5) { // Increased to 1.5MB to match rules if possible, but Firestore limit is strict. Actually 1MB is safer for Base64.
      alert('파일 크기가 너무 큽니다. 1MB 이하의 이미지를 사용해 주세요.');
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      setter(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleCustomLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const inputId = loginForm.id.trim();
    const inputPw = loginForm.pw.trim();

    if (inputId === CUSTOM_ADMIN_ID && inputPw === CUSTOM_ADMIN_PW) {
      setIsCustomAuthed(true);
      sessionStorage.setItem('admin_custom_auth', 'true');
      setLoginError('');
    } else {
      setLoginError('아이디 또는 비밀번호가 일치하지 않습니다.');
    }
  };

  const handleGoogleLogin = async () => {
    if (isAuthLoading) return;
    setIsAuthLoading(true);
    setAuthPopupError('');
    try {
      await loginWithGoogle();
    } catch (error: any) {
      console.error('Google login error:', error);
      if (error.code === 'auth/cancelled-popup-request') {
        setAuthPopupError('로그인 팝업이 이미 열려있거나 취소되었습니다. 잠시 후 다시 시도해 주세요.');
      } else if (error.code === 'auth/popup-closed-by-user') {
        setAuthPopupError('로그인 팝업이 사용자에 의해 닫혔습니다.');
      } else {
        setAuthPopupError('로그인 중 오류가 발생했습니다. 다시 시도해 주세요.');
      }
    } finally {
      setIsAuthLoading(false);
    }
  };

  useEffect(() => {
    if (isCustomAuthed) {
      // Allow access without Google user if custom auth is successful
      setIsAdmin(true);

      // Subscriptions
      const unsubBlog = onSnapshot(query(collection(db, 'blog_posts'), orderBy('createdAt', 'desc')), (snapshot) => {
        setBlogPosts(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as BlogPost)));
      }, (error) => handleFirestoreError(error, OperationType.LIST, 'blog_posts'));

      const unsubNotice = onSnapshot(query(collection(db, 'notices'), orderBy('createdAt', 'desc')), (snapshot) => {
        setNotices(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Notice)));
      }, (error) => handleFirestoreError(error, OperationType.LIST, 'notices'));

      const unsubGallery = onSnapshot(query(collection(db, 'gallery'), orderBy('createdAt', 'desc')), (snapshot) => {
        setGallery(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as GalleryItem)));
      }, (error) => handleFirestoreError(error, OperationType.LIST, 'gallery'));

      const unsubConfig = onSnapshot(collection(db, 'config'), (snapshot) => {
        const conf: Record<string, AppConfig> = {};
        snapshot.docs.forEach(d => {
          const data = d.data() as AppConfig;
          conf[data.type] = { id: d.id, ...data };
        });
        setConfig(conf);
      }, (error) => handleFirestoreError(error, OperationType.LIST, 'config'));

      const unsubInsta = onSnapshot(query(collection(db, 'instagram_posts'), orderBy('createdAt', 'desc')), (snapshot) => {
        setInstaPosts(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as InstagramPost)));
      }, (error) => handleFirestoreError(error, OperationType.LIST, 'instagram_posts'));

      return () => {
        unsubBlog(); unsubNotice(); unsubGallery(); unsubConfig(); unsubInsta();
      };
    }
  }, [isCustomAuthed]);

  const handleLogout = () => {
    sessionStorage.removeItem('admin_custom_auth');
    setIsCustomAuthed(false);
    logout();
  };

  if (!isCustomAuthed) {
    return (
      <div className="min-h-screen bg-body-bg flex flex-col items-center justify-center p-4">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md glass-card p-8 md:p-12 border-t-8 border-t-brand-red flex flex-col items-center"
        >
          <div className="w-20 h-20 bg-brand-red/10 rounded-full flex items-center justify-center mb-8">
            <LayoutDashboard size={40} className="text-brand-red" />
          </div>
          <h1 className="text-3xl font-black text-white mb-2 tracking-tighter uppercase">ADMIN ACCESS</h1>
          <p className="text-gray-500 text-xs font-bold uppercase tracking-widest mb-8">서대문 천지신당 백마장군</p>
          
          <form onSubmit={handleCustomLogin} className="w-full space-y-6">
            <div className="space-y-2">
              <label className="text-[10px] uppercase font-black text-gray-400 tracking-widest">Administrator ID</label>
              <input 
                type="text"
                value={loginForm.id}
                onChange={e => setLoginForm({...loginForm, id: e.target.value})}
                placeholder="ID"
                className="w-full bg-black border border-[#333] rounded px-4 py-4 focus:border-brand-red outline-none text-white font-bold transition-all"
                required
              />
            </div>
            <div className="space-y-2">
              <label className="text-[10px] uppercase font-black text-gray-400 tracking-widest">Security Code</label>
              <input 
                type="password"
                value={loginForm.pw}
                onChange={e => setLoginForm({...loginForm, pw: e.target.value})}
                placeholder="PASSWORD"
                className="w-full bg-black border border-[#333] rounded px-4 py-4 focus:border-brand-red outline-none text-white font-bold tracking-widest transition-all"
                required
              />
            </div>
            
            {loginError && <p className="text-brand-red text-[10px] font-bold animate-pulse">{loginError}</p>}
            
            <button 
              type="submit"
              className="w-full bg-brand-red text-white py-5 rounded font-black text-xs uppercase tracking-[0.3em] shadow-[0_10px_20px_rgba(193,39,45,0.3)] hover:bg-brand-orange transition-all transform active:scale-95"
            >
              Sign In Now
            </button>
          </form>
          
          <Link to="/" className="mt-10 text-gray-500 hover:text-white flex items-center gap-2 text-[10px] font-black uppercase tracking-widest transition-colors">
            <HomeIcon size={14} /> Back to Temple
          </Link>
        </motion.div>
      </div>
    );
  }



  const handleAddBlog = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await addDoc(collection(db, 'blog_posts'), {
        ...newBlog,
        createdAt: serverTimestamp()
      });
      setNewBlog({ title: '', url: '' });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'blog_posts');
    }
  };

  const handleAddNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await addDoc(collection(db, 'notices'), {
        content: newNotice,
        createdAt: serverTimestamp()
      });
      setNewNotice('');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'notices');
    }
  };

  const handleAddGallery = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await addDoc(collection(db, 'gallery'), {
        imageUrl: newGalleryUrl,
        createdAt: serverTimestamp()
      });
      setNewGalleryUrl('');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'gallery');
    }
  };

  const handleUpdateConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const existing = config[newConfig.type];
      if (existing) {
        await updateDoc(doc(db, 'config', existing.id!), {
          imageUrl: newConfig.imageUrl,
          updatedAt: serverTimestamp()
        });
      } else {
        await addDoc(collection(db, 'config'), {
          ...newConfig,
          updatedAt: serverTimestamp()
        });
      }
      setNewConfig({ ...newConfig, imageUrl: '' });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'config');
    }
  };

  const handleAddInsta = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await addDoc(collection(db, 'instagram_posts'), {
        ...newInsta,
        createdAt: serverTimestamp()
      });
      setNewInsta({ title: '', url: '', imageUrl: '' });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'instagram_posts');
    }
  };

  const handleDelete = async (coll: string, id: string) => {
    setIsDeleting(id);
    try {
      await deleteDoc(doc(db, coll, id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `${coll}/${id}`);
    } finally {
      setIsDeleting(null);
    }
  };

  return (
    <div className="min-h-screen bg-body-bg flex flex-col md:flex-row border-x-0 md:border-x-8 border-dark-gray text-[#F5F5F0]">
      {/* Sidebar */}
      <aside className="w-full md:w-64 border-b md:border-b-0 md:border-r border-[#333] p-6 flex flex-col gap-8 bg-[#0A0A0A]">
        <div className="flex items-center gap-3 text-brand-orange">
          <LayoutDashboard />
          <h2 className="text-xl font-bold tracking-tighter">Admin Panel</h2>
        </div>

        <nav className="flex flex-col gap-2">
          {[
            { id: 'blog', label: '블로그 관리', icon: MessageSquare },
            { id: 'instagram', label: '인스타그램 관리', icon: Instagram },
            { id: 'notice', label: '공지사항 관리', icon: Bell },
            { id: 'gallery', label: '갤러리 관리', icon: ImageIcon },
            { id: 'config', label: '앱 설정', icon: Settings },
            { id: 'seo', label: 'RSS / 사이트맵', icon: Rss },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={cn(
                "flex items-center gap-3 px-4 py-3 rounded-lg transition-all text-sm font-bold uppercase tracking-wider",
                activeTab === tab.id ? "bg-brand-red text-white shadow-lg" : "text-gray-400 hover:bg-white/5 hover:text-white"
              )}
            >
              <tab.icon size={18} />
              {tab.label}
            </button>
          ))}
        </nav>

        <div className="mt-auto pt-6 border-t border-[#333] flex flex-col gap-4">
          <Link to="/" className="flex items-center gap-2 text-gray-500 hover:text-white text-xs font-bold uppercase tracking-widest transition-colors">
            <HomeIcon size={16} /> Home
          </Link>
          <button onClick={handleLogout} className="flex items-center gap-2 text-red-900 hover:text-red-600 text-xs font-bold uppercase tracking-widest transition-colors">
            <LogOut size={16} /> Logout
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-6 md:p-10 overflow-y-auto max-h-screen">
        <header className="mb-10 flex border-b border-[#333] pb-6 items-end justify-between">
          <div>
            <div className="text-brand-orange text-[10px] font-bold tracking-[0.3em] uppercase mb-1 italic">Dashboard</div>
            <h1 className="text-3xl md:text-4xl font-bold capitalize tracking-tighter">{activeTab} Management</h1>
          </div>
          <div className="px-3 py-1 bg-[#222] border border-[#444] rounded text-[10px] text-gray-400 font-mono hidden md:block">
            ADMIN MODE ACTIVE
          </div>
        </header>

        {activeTab === 'blog' && (
          <div className="space-y-8">
            <form onSubmit={handleAddBlog} className="glass-card p-6 md:p-8 space-y-6">
              <h3 className="text-lg font-bold flex items-center gap-2 uppercase tracking-widest text-brand-orange"><Plus size={18}/> New Blog Post</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-[10px] uppercase font-bold text-gray-500">Post Title</label>
                  <input 
                    type="text" placeholder="Enter title..." required value={newBlog.title}
                    onChange={e => setNewBlog({...newBlog, title: e.target.value})}
                    className="w-full bg-[#050505] border border-[#333] rounded px-4 py-3 focus:border-brand-red outline-none text-white transition-colors"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] uppercase font-bold text-gray-500">URL Address</label>
                  <input 
                    type="url" placeholder="https://..." required value={newBlog.url}
                    onChange={e => setNewBlog({...newBlog, url: e.target.value})}
                    className="w-full bg-[#050505] border border-[#333] rounded px-4 py-3 focus:border-brand-red outline-none text-white transition-colors"
                  />
                </div>
              </div>
              <button type="submit" className="w-full bg-brand-red py-4 rounded font-bold text-xs uppercase tracking-widest shadow-lg hover:bg-brand-orange transition-all">Add Post</button>
            </form>

            <div className="grid gap-3">
              {blogPosts.map((post) => (
                <div key={post.id} className="glass-card p-4 md:p-6 flex items-center justify-between group hover:border-brand-red transition-all border-l-4 border-l-[#333] hover:border-l-brand-red gap-4">
                  <div className="flex-1 min-w-0">
                    <h4 className="font-bold text-lg md:text-xl truncate">{post.title}</h4>
                    <p className="text-[10px] text-gray-500 font-mono truncate">{post.url}</p>
                  </div>
                  <button 
                    onClick={() => handleDelete('blog_posts', post.id!)} 
                    disabled={isDeleting === post.id}
                    className="text-red-900 p-3 hover:bg-red-900/10 rounded transition-all disabled:opacity-50"
                  >
                    {isDeleting === post.id ? <Loader2 size={24} className="animate-spin" /> : <Trash2 size={24} />}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'instagram' && (
          <div className="space-y-8 text-[#F5F5F0]">
            <form onSubmit={handleAddInsta} className="glass-card p-6 md:p-8 space-y-6 text-sm border-t-4 border-t-brand-orange">
              <h3 className="text-lg font-bold flex items-center gap-2 uppercase tracking-widest text-brand-orange"><Plus size={18}/> New Instagram Post</h3>
              <div className="grid grid-cols-1 gap-6">
                <div className="space-y-2">
                   <label className="text-[10px] uppercase font-bold text-gray-500">Caption / Title</label>
                   <input 
                     type="text" placeholder="Caption / Title" required value={newInsta.title}
                     onChange={e => setNewInsta({...newInsta, title: e.target.value})}
                     className="w-full bg-[#050505] border border-[#333] rounded px-4 py-3 focus:border-brand-red outline-none text-white"
                   />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] uppercase font-bold text-gray-500">Post Link (Instagram URL)</label>
                    <input 
                      type="url" placeholder="https://instagram.com/p/..." required value={newInsta.url}
                      onChange={e => setNewInsta({...newInsta, url: e.target.value})}
                      className="w-full bg-[#050505] border border-[#333] rounded px-4 py-3 focus:border-brand-red outline-none text-white transition-all"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] uppercase font-bold text-gray-500 font-sans">Image Attachment (Upload)</label>
                    <div className="flex gap-2">
                      <label className="flex-1 cursor-pointer group">
                        <div className="w-full bg-[#050505] border border-dashed border-[#444] group-hover:border-brand-orange text-gray-500 group-hover:text-white rounded px-4 py-3 flex items-center justify-between transition-all">
                          <span className="text-xs truncate">{newInsta.imageUrl ? "이미지 선택됨" : "사진 업로드 (클릭)"}</span>
                          <ImageIcon size={18} />
                        </div>
                        <input 
                          type="file" accept="image/*" className="hidden" 
                          onChange={e => handleFileUpload(e, (url) => setNewInsta({...newInsta, imageUrl: url}))}
                        />
                      </label>
                      {newInsta.imageUrl && (
                        <div className="w-12 h-12 rounded border border-[#333] overflow-hidden bg-black flex-shrink-0">
                          <img src={newInsta.imageUrl} className="w-full h-full object-cover" />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
              <button type="submit" className="w-full bg-brand-orange text-black py-4 rounded font-bold text-xs uppercase tracking-widest shadow-lg hover:bg-white transition-all transform active:scale-95">Add Instagram Post</button>
            </form>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {instaPosts.map((post) => (
                <div key={post.id} className="glass-card overflow-hidden group border-b-4 border-brand-orange">
                  <div className="aspect-square relative flex items-center justify-center bg-black">
                     <img src={post.imageUrl} className="w-full h-full object-cover opacity-60 group-hover:opacity-100 transition-opacity" />
                  </div>
                  <div className="p-4 flex items-center justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <h4 className="font-bold truncate text-sm">{post.title}</h4>
                      <p className="text-[10px] text-gray-500 truncate">{post.url}</p>
                    </div>
                    <button 
                      onClick={() => handleDelete('instagram_posts', post.id!)} 
                      disabled={isDeleting === post.id}
                      className="text-red-900 p-2 hover:bg-red-900/10 rounded transition-all disabled:opacity-50"
                    >
                      {isDeleting === post.id ? <Loader2 size={18} className="animate-spin" /> : <Trash2 size={18} />}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'notice' && (
          <div className="space-y-8">
            <form onSubmit={handleAddNotice} className="glass-card p-8 space-y-6">
              <h3 className="text-lg font-bold flex items-center gap-2 uppercase tracking-widest text-brand-orange"><Bell size={18}/> New Notice</h3>
              <textarea 
                placeholder="Notice content..." required value={newNotice}
                onChange={e => setNewNotice(e.target.value)}
                className="w-full bg-[#050505] border border-[#333] rounded p-6 focus:border-brand-red outline-none text-white h-40 text-lg italic"
              />
              <button type="submit" className="w-full bg-brand-red py-4 rounded font-bold text-xs uppercase tracking-widest shadow-lg hover:bg-brand-orange transition-all">Publish Notice</button>
            </form>

            <div className="grid gap-4">
              {notices.map((n) => (
                <div key={n.id} className="glass-card p-8 flex gap-8 hover:border-brand-orange transition-all border-l-4 border-l-brand-red">
                  <div className="flex-1">
                    <p className="text-xl italic whitespace-pre-wrap leading-relaxed">"{n.content}"</p>
                    <div className="text-[10px] text-gray-500 mt-4 font-mono uppercase tracking-widest">{n.createdAt?.toDate().toLocaleString()}</div>
                  </div>
                  <button 
                    onClick={() => handleDelete('notices', n.id!)} 
                    disabled={isDeleting === n.id}
                    className="text-red-900 border border-[#333] p-4 hover:bg-red-900/10 rounded transition-all self-start disabled:opacity-50"
                  >
                    {isDeleting === n.id ? <Loader2 size={24} className="animate-spin" /> : <Trash2 size={24} />}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'gallery' && (
          <div className="space-y-8">
            <form onSubmit={handleAddGallery} className="glass-card p-6 md:p-10 space-y-8 border-t-4 border-t-brand-orange">
              <h3 className="text-xl font-bold flex items-center gap-2 text-brand-orange uppercase tracking-[0.2em] mb-4">
                <ImageIcon size={20}/> Add Photo To Gallery
              </h3>
              
              <div className="space-y-6">
                <div className="space-y-3">
                  <label className="text-[10px] uppercase font-black text-gray-500 tracking-widest">Image Attachment / Upload</label>
                  <div className="flex gap-4">
                    <label className="flex-1 cursor-pointer group">
                      <div className="w-full bg-[#050505] border border-dashed border-[#444] group-hover:border-brand-red text-gray-500 group-hover:text-white rounded px-4 py-8 flex flex-col items-center justify-center gap-2 transition-all">
                        <ImageIcon size={24} />
                        <span className="text-xs font-bold">{newGalleryUrl ? "이미지 선택됨" : "사진 파일 선택 (클릭)"}</span>
                      </div>
                      <input 
                        type="file" accept="image/*" className="hidden" 
                        onChange={e => handleFileUpload(e, (url) => setNewGalleryUrl(url))}
                      />
                    </label>
                    {newGalleryUrl && (
                      <div className="w-24 h-24 rounded border border-[#333] overflow-hidden bg-black flex-shrink-0">
                        <img src={newGalleryUrl} className="w-full h-full object-cover" />
                      </div>
                    )}
                  </div>
                </div>

                <div className="space-y-3">
                  <label className="text-[10px] uppercase font-black text-gray-500 tracking-widest">Or External Image URL</label>
                  <input 
                    type="url" placeholder="https://..." value={newGalleryUrl.startsWith('data:') ? '' : newGalleryUrl}
                    onChange={e => setNewGalleryUrl(e.target.value)}
                    className="w-full bg-[#050505] border border-[#333] rounded px-4 py-4 focus:border-brand-red outline-none text-white transition-colors"
                  />
                </div>
              </div>

              <button type="submit" className="w-full bg-brand-red py-4 rounded font-black text-xs uppercase tracking-[.2em] shadow-lg hover:bg-brand-orange transition-all">
                Upload to Gallery
              </button>
            </form>

            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
              {gallery.map((item) => (
                <div key={item.id} className="aspect-square bg-[#0A0A0A] border border-[#333] rounded group relative overflow-hidden p-1">
                  <img src={item.imageUrl} alt="Gallery" className="w-full h-full object-cover opacity-50 group-hover:opacity-100 transition-opacity" referrerPolicy="no-referrer" />
                  <button 
                    onClick={() => handleDelete('gallery', item.id!)} 
                    disabled={isDeleting === item.id}
                    className="absolute bottom-2 right-2 bg-red-900/50 text-[10px] text-white px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity uppercase font-bold disabled:opacity-50"
                  >
                    {isDeleting === item.id ? "Deleting..." : "Delete"}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'config' && (
          <div className="space-y-8 max-w-4xl">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {/* Form Box */}
              <form onSubmit={handleUpdateConfig} className="glass-card p-6 md:p-10 space-y-8 border-t-4 border-t-brand-orange">
                <h3 className="text-xl font-bold flex items-center gap-2 text-brand-orange uppercase tracking-[0.2em] mb-4">
                  <Settings size={20}/> App Theme Settings
                </h3>
                
                <div className="space-y-6">
                  <div className="space-y-3">
                    <label className="text-[10px] uppercase font-black text-gray-500 tracking-widest">Select Target Asset</label>
                    <select 
                      value={newConfig.type}
                      onChange={e => setNewConfig({...newConfig, type: e.target.value as any})}
                      className="w-full bg-[#050505] border border-[#333] rounded px-4 py-4 text-white font-bold tracking-widest uppercase text-xs appearance-none focus:border-brand-orange outline-none"
                    >
                      <option value="main_image">Main Hero Background</option>
                      <option value="app_icon">Website Logo / Icon</option>
                    </select>
                  </div>

                  <div className="space-y-3">
                    <label className="text-[10px] uppercase font-black text-gray-500 tracking-widest">Attachment / Upload</label>
                    <div className="flex gap-3">
                        <label className="flex-1 cursor-pointer group">
                        <div className="w-full bg-[#050505] border border-dashed border-[#444] group-hover:border-brand-red text-gray-500 group-hover:text-white rounded px-4 py-4 flex items-center justify-between transition-all">
                            <span className="text-xs font-bold">{newConfig.imageUrl ? "이미지 업로드됨" : "배경/아이콘 파일 선택"}</span>
                            <Plus size={18} />
                        </div>
                        <input 
                            type="file" accept="image/*" className="hidden" 
                            onChange={e => handleFileUpload(e, (url) => setNewConfig({...newConfig, imageUrl: url}))}
                        />
                        </label>
                        {newConfig.imageUrl && (
                            <div className="w-14 h-14 rounded border border-[#333] overflow-hidden bg-black flex-shrink-0">
                                <img src={newConfig.imageUrl} className="w-full h-full object-cover" />
                            </div>
                        )}
                    </div>
                    <p className="text-[10px] text-gray-600 italic mt-2">* 메인 배경이나 공식 로고 이미지를 업로드해 주세요.</p>
                  </div>
                </div>

                <button type="submit" className="w-full bg-brand-orange text-black py-5 rounded font-black text-xs uppercase tracking-[.2em] shadow-xl hover:bg-white transition-all transform active:scale-95">
                  Update Asset Now
                </button>
              </form>

              {/* Status Box */}
              <div className="flex flex-col gap-4">
                <div className="glass-card p-6 bg-brand-red/5 border-brand-red/20">
                  <h4 className="text-xs font-bold text-brand-red uppercase mb-4 tracking-widest">Live Status</h4>
                  <div className="space-y-4">
                    {(Object.values(config) as AppConfig[]).map((conf) => (
                      <div key={conf.id} className="flex items-center gap-4 bg-black/40 p-3 rounded border border-white/5">
                        <div className="w-16 h-16 bg-black rounded flex items-center justify-center overflow-hidden border border-white/10">
                          <img src={conf.imageUrl} className="w-full h-full object-cover" />
                        </div>
                        <div className="flex-1">
                          <div className="text-[9px] font-black uppercase text-gray-500">{conf.type.replace('_', ' ')}</div>
                          <div className="text-xs font-bold truncate max-w-[150px]">{conf.imageUrl}</div>
                        </div>
                        <button 
                          onClick={() => handleDelete('config', conf.id!)} 
                          disabled={isDeleting === conf.id}
                          className="text-red-900 border border-[#333] p-2 hover:bg-red-900/10 rounded transition-all disabled:opacity-50"
                        >
                          {isDeleting === conf.id ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'seo' && (
          <div className="space-y-8 max-w-4xl">
            <div className="glass-card p-6 md:p-10 space-y-6 border-t-4 border-t-brand-orange">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h3 className="text-xl font-bold flex items-center gap-2 text-brand-orange uppercase tracking-[0.15em]">
                    <Rss size={20} /> RSS · 사이트맵 생성 및 다운로드
                  </h3>
                  <p className="text-xs text-gray-400 mt-2">
                    등록된 공지사항({notices.length}건)과 블로그 글({blogPosts.length}건)을 포함해 네이버 서치어드바이저용 XML 파일을 바로 다운로드할 수 있습니다.
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] uppercase font-black text-gray-500 tracking-widest">
                  사이트 대표 도메인 (URL)
                </label>
                <input
                  type="url"
                  value={seoSiteUrl}
                  onChange={(e) => setSeoSiteUrl(e.target.value)}
                  placeholder="https://example.com"
                  className="w-full bg-[#050505] border border-[#333] rounded px-4 py-3 focus:border-brand-red outline-none text-white font-mono text-sm"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => downloadXmlFile('sitemap.xml', generateSitemapXml(seoSiteUrl))}
                  className="flex items-center justify-center gap-3 bg-brand-red hover:bg-brand-orange text-white py-4 px-6 rounded font-black text-xs uppercase tracking-widest transition-all"
                >
                  <Download size={18} /> sitemap.xml 다운로드
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadXmlFile(
                      'rss.xml',
                      generateRssXml(seoSiteUrl, { blogPosts, notices })
                    )
                  }
                  className="flex items-center justify-center gap-3 bg-brand-orange hover:bg-white text-black py-4 px-6 rounded font-black text-xs uppercase tracking-widest transition-all"
                >
                  <Download size={18} /> rss.xml 다운로드
                </button>
              </div>

              <div className="flex flex-wrap gap-4 text-xs text-gray-400 pt-2">
                <a
                  href="/sitemap.xml"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-white underline"
                >
                  <ExternalLink size={12} /> 서버 /sitemap.xml 보기
                </a>
                <a
                  href="/rss.xml"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-white underline"
                >
                  <ExternalLink size={12} /> 서버 /rss.xml 보기
                </a>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="glass-card p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-brand-red uppercase tracking-widest flex items-center gap-2">
                    <FileCode size={14} /> sitemap.xml 미리보기
                  </span>
                </div>
                <pre className="bg-[#050505] border border-[#222] rounded p-4 text-[11px] text-gray-300 font-mono overflow-x-auto max-h-72">
                  {generateSitemapXml(seoSiteUrl)}
                </pre>
              </div>

              <div className="glass-card p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-brand-orange uppercase tracking-widest flex items-center gap-2">
                    <Rss size={14} /> rss.xml 미리보기
                  </span>
                </div>
                <pre className="bg-[#050505] border border-[#222] rounded p-4 text-[11px] text-gray-300 font-mono overflow-x-auto max-h-72">
                  {generateRssXml(seoSiteUrl, { blogPosts, notices })}
                </pre>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
