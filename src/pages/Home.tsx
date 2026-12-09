import React, { useState, useEffect } from 'react';
import { 
  collection, 
  query, 
  orderBy, 
  limit, 
  onSnapshot, 
  getDocs 
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { User } from 'firebase/auth';
import { BlogPost, Notice, GalleryItem, AppConfig, InstagramPost } from '../types';
import { 
  Phone, 
  Youtube, 
  Instagram,
  ExternalLink, 
  ChevronRight, 
  Bell,
  MessageCircle,
  Play,
  ArrowRight,
  MapPin
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import { Link } from 'react-router-dom';

const PHONE_NUMBER = '010-5597-8312';

const CONSULTATION_FIELDS = [
  {
    title: '신점 (영적 상담)',
    desc: '신령님께 직접 묻는 탁월한 영적 혜안과 정확한 공수.',
    bgColor: 'bg-[#1A1A1A]',
    icon: '🔮'
  },
  {
    title: '궁합/사업운/재물운',
    desc: '성공적인 사업 경영과 평생의 인연, 재물이 모이는 길을 제시합니다.',
    bgColor: 'bg-[#222]',
    icon: '💰'
  },
  {
    title: '작명/부적/풍수',
    desc: '운명을 바꾸는 이름과 나를 지켜주는 부적, 편안한 공간 인테리어 가이드.',
    bgColor: 'bg-[#1A1A1A]',
    icon: '📜'
  },
  {
    title: '빙의/퇴마',
    desc: '풀리지 않는 영적 문제, 빙의와 고충을 정통 방법으로 치유합니다.',
    bgColor: 'bg-[#222]',
    icon: '🕯️'
  }
];

export default function Home({ user }: { user: User | null }) {
  const [rssBlogPosts, setRssBlogPosts] = useState<BlogPost[]>([]);
  const [firestoreBlogPosts, setFirestoreBlogPosts] = useState<BlogPost[]>([]);
  const [instaPosts, setInstaPosts] = useState<InstagramPost[]>([]);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [gallery, setGallery] = useState<GalleryItem[]>([]);
  const [config, setConfig] = useState<Record<string, AppConfig>>({});

  useEffect(() => {
    let active = true;

    const loadBlogRss = async () => {
      try {
        const res = await fetch('/api/blog-posts?limit=5');
        const contentType = res.headers.get('content-type') || '';
        if (res.ok && contentType.includes('application/json')) {
          const data = await res.json();
          if (active && Array.isArray(data.posts) && data.posts.length > 0) {
            setRssBlogPosts(data.posts.slice(0, 5));
            return;
          }
        }
      } catch {
        // Ignore and try public RSS fallback
      }

      try {
        const fallbackRes = await fetch(
          'https://api.rss2json.com/v1/api.json?rss_url=' +
            encodeURIComponent('https://rss.blog.naver.com/general_whitehorse.xml')
        );
        if (fallbackRes.ok) {
          const fallbackData = await fallbackRes.json();
          if (active && fallbackData?.status === 'ok' && Array.isArray(fallbackData.items)) {
            const mapped: BlogPost[] = fallbackData.items.slice(0, 5).map((item: any, idx: number) => ({
              id: item.guid || `rss2json-${idx}`,
              title: item.title || '',
              url: item.link || 'https://blog.naver.com/general_whitehorse',
              pubDate: item.pubDate || '',
            }));
            if (mapped.length > 0) {
              setRssBlogPosts(mapped);
            }
          }
        }
      } catch {
        // Fallback to Firestore blog_posts
      }
    };

    loadBlogRss();

    const unsubBlog = onSnapshot(query(collection(db, 'blog_posts'), orderBy('createdAt', 'desc'), limit(5)), (snapshot) => {
      setFirestoreBlogPosts(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as BlogPost)));
    }, (error) => handleFirestoreError(error, OperationType.GET, 'blog_posts'));

    const unsubInsta = onSnapshot(query(collection(db, 'instagram_posts'), orderBy('createdAt', 'desc'), limit(6)), (snapshot) => {
      setInstaPosts(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as InstagramPost)));
    }, (error) => handleFirestoreError(error, OperationType.GET, 'instagram_posts'));

    const unsubNotice = onSnapshot(query(collection(db, 'notices'), orderBy('createdAt', 'desc')), (snapshot) => {
      setNotices(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Notice)));
    }, (error) => handleFirestoreError(error, OperationType.GET, 'notices'));

    const unsubGallery = onSnapshot(query(collection(db, 'gallery'), orderBy('createdAt', 'desc')), (snapshot) => {
      setGallery(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as GalleryItem)));
    }, (error) => handleFirestoreError(error, OperationType.GET, 'gallery'));

    const unsubConfig = onSnapshot(collection(db, 'config'), (snapshot) => {
      const conf: Record<string, AppConfig> = {};
      snapshot.docs.forEach(d => {
        const data = d.data() as AppConfig;
        conf[data.type] = { id: d.id, ...data };
      });
      setConfig(conf);
    }, (error) => handleFirestoreError(error, OperationType.GET, 'config'));

    return () => {
      active = false;
      unsubBlog(); unsubNotice(); unsubGallery(); unsubConfig(); unsubInsta();
    };
  }, []);

  const blogPosts = (rssBlogPosts.length > 0 ? rssBlogPosts : firestoreBlogPosts).slice(0, 5);

  const formatBlogDate = (post: BlogPost) => {
    if (post.pubDate) {
      const parsed = new Date(post.pubDate);
      if (!Number.isNaN(parsed.getTime())) {
        return parsed.toLocaleDateString('ko-KR');
      }
    }
    if (post.createdAt?.toDate) {
      return post.createdAt.toDate().toLocaleDateString('ko-KR');
    }
    return '';
  };

  const handleCall = () => {
    window.location.href = `tel:${PHONE_NUMBER}`;
  };

  const mainImageUrl = config['main_image']?.imageUrl || 'https://ais-dev-5udo222ceawl2istdytuxg-502686647289.asia-northeast1.run.app/artifact/67d64380-496a-4933-bf72-19e4871031b2_0.png';
  const logoUrl = config['app_icon']?.imageUrl || '';

  return (
    <div className="min-h-screen bg-body-bg text-[#F5F5F0] select-none border-x-0 md:border-x-8 border-dark-gray flex flex-col items-center overflow-x-hidden">
      {/* Header/Nav */}
      <nav className="fixed top-0 w-full z-50 bg-[#0A0A0A] border-b border-[#333]">
        <div className="max-w-7xl mx-auto px-4 md:px-6 h-20 flex items-center justify-center">
          <Link to="/" className="flex items-center gap-4">
            {logoUrl && (
              <img src={logoUrl} alt="Logo" className="w-8 h-8 object-contain" />
            )}
            <h1 className="text-xl md:text-2xl font-bold tracking-tighter text-brand-orange">
              서대문 <span className="text-white">천지신당 백마장군</span>
            </h1>
          </Link>
          <div className="flex items-center gap-3">
            {/* Header links removed as per request */}
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative w-full h-[90vh] flex items-center justify-center overflow-hidden">
        <div className="absolute inset-0">
          <img 
            src={mainImageUrl} 
            alt="Main Bhuddism" 
            className="w-full h-full object-cover opacity-60"
            style={{ objectPosition: 'center 20%' }}
            referrerPolicy="no-referrer"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-body-bg via-transparent to-black/20" />
        </div>
        
        <div className="relative z-10 text-center px-4 max-w-5xl">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
          >
            <div className="inline-block px-4 py-1 border border-brand-orange text-brand-orange text-[10px] md:text-xs tracking-[0.4em] uppercase mb-8 mx-auto font-black">
              K-SHAMAN
            </div>
            <h1 className="text-4xl md:text-9xl font-bold text-white mb-8 leading-[1.1] tracking-tighter mx-auto">
              천지를 뒤흔드는<br/>
              <span className="text-brand-red">강렬한 공수</span>
            </h1>
            <p className="text-lg md:text-2xl text-gray-300 mb-12 tracking-tight max-w-3xl mx-auto italic">
              "막힌 운명을 뚫고, 어둠속에서 빛을 찾아드립니다."
            </p>
            <div className="flex flex-col sm:flex-row gap-4 md:gap-6 justify-center max-w-sm md:max-w-none mx-auto w-full">
              <button 
                onClick={handleCall}
                className="w-full sm:w-auto px-12 py-4 md:py-5 bg-brand-red text-white rounded font-bold transition-all text-sm uppercase tracking-widest hover:bg-brand-orange shadow-[0_0_20px_rgba(193,39,45,0.5)]"
              >
                상담 전화 걸기
              </button>
              <a 
                href="#consultation" 
                className="w-full sm:w-auto px-12 py-4 md:py-5 bg-white/5 hover:bg-white/10 text-center border border-white/20 rounded font-bold transition-all duration-300 text-sm uppercase tracking-widest flex items-center justify-center gap-2 hover:gap-4 hover:border-white/40"
              >
                상담 분야 보기 <ChevronRight size={20} />
              </a>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Notice Banner */}
      <footer className="h-16 w-full bg-[#0A0A0A] border-y border-[#222] flex items-center px-4 md:px-8 justify-between sticky top-20 z-40">
        <div className="flex items-center gap-6 w-full max-w-7xl mx-auto">
          <span className="text-[10px] font-bold text-brand-orange uppercase tracking-[0.3em] whitespace-nowrap">Notice</span>
          <div className="overflow-hidden w-full">
            <marquee className="text-xs text-gray-400">
              {notices.length > 0 
                ? notices.map(n => n.content).join(' | ') 
                : "영업시간 안내: 오전 9시 ~ 오후 9시 (예약 필수) | 상담 중에는 전화를 받을 수 없으니 문자를 남겨주세요."}
            </marquee>
          </div>
        </div>
      </footer>

      {/* Consultation Fields */}
      <section id="consultation" className="w-full py-10 px-6">
        <div className="max-w-7xl mx-auto">
          <div className="mb-20 text-center">
            <div className="text-brand-orange text-xs font-bold tracking-widest mb-2 uppercase">Core Services</div>
            <h2 className="text-4xl md:text-6xl font-bold text-white mb-4 tracking-tighter">진로와 운명의 길잡이</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {CONSULTATION_FIELDS.map((field, i) => (
              <motion.div
                key={i}
                whileHover={{ borderColor: '#C1272D' }}
                className="bg-card-bg border border-[#333] p-6 md:p-10 rounded-lg relative group transition-all text-center flex flex-col items-center"
              >
                <div className="text-brand-orange text-xs font-bold mb-1 italic">CATEGORY 0{i+1}</div>
                <h3 className="text-2xl md:text-3xl font-bold mb-4 text-white">{field.title}</h3>
                <p className="text-gray-400 text-sm mb-10 leading-relaxed max-w-md">{field.desc}</p>
                <button 
                  onClick={handleCall}
                  className="w-full py-4 bg-white/5 hover:bg-brand-red text-white text-center border border-white/10 hover:border-brand-red rounded font-bold transition-all duration-300 text-xs uppercase tracking-widest hover:shadow-[0_0_15px_rgba(193,39,45,0.3)] transform hover:-translate-y-1"
                >
                  상담 신청하기
                </button>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Blog & Instagram Section */}
      <section className="w-full py-10 px-6 bg-[#050505] border-y border-[#222]">
        <div className="max-w-7xl mx-auto flex flex-col gap-8">
          {/* Blog Box (Top - Horizontal) */}
          <div className="w-full">
            <div className="glass-card p-6 md:p-10 border-t-4 border-t-brand-red">
              <div className="flex justify-between items-center mb-8 border-b border-[#222] pb-4">
                <h2 className="text-sm font-bold text-brand-red italic tracking-widest uppercase">Naver Blog</h2>
                <a href="https://blog.naver.com/general_whitehorse" target="_blank" rel="noreferrer" className="text-[10px] underline text-gray-500 hover:text-white transition-colors duration-300">VISIT BLOG</a>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                {blogPosts.map((post) => (
                  <a key={post.id || post.url} href={post.url} target="_blank" rel="noreferrer" className="flex flex-col justify-between bg-[#0A0A0A] border border-[#222] p-5 hover:border-brand-red hover:bg-[#111] transition-all duration-300 group rounded-lg transform hover:-translate-y-1">
                    <div>
                      <div className="text-[9px] font-bold text-brand-red mb-2 uppercase tracking-widest">{formatBlogDate(post)}</div>
                      <div className="text-sm font-bold group-hover:text-brand-orange transition-colors duration-300 line-clamp-3 leading-snug mb-4">{post.title}</div>
                    </div>
                    <div className="inline-flex items-center gap-1 text-[10px] text-gray-500 font-bold group-hover:text-white transition-colors duration-300 mt-auto">
                      READ MORE <ChevronRight size={12} className="group-hover:translate-x-1 transition-transform" />
                    </div>
                  </a>
                ))}
                {blogPosts.length === 0 && (
                  <div className="col-span-full py-12 text-center text-gray-600 text-sm italic">블로그 글을 불러오는 중입니다.</div>
                )}
              </div>
            </div>
          </div>

          {/* Instagram Box (Bottom - Horizontal) */}
          <div className="w-full">
            <div className="glass-card p-6 md:p-10 border-t-4 border-t-brand-orange">
              <div className="flex justify-between items-center mb-8 border-b border-[#222] pb-4">
                <h2 className="text-sm font-bold text-brand-orange italic tracking-widest uppercase">Instagram Feed</h2>
                <a href="https://www.instagram.com/baegmajanggun/" target="_blank" rel="noreferrer" className="text-[10px] underline text-gray-500 hover:text-white uppercase transition-colors duration-300">@baegmajanggun</a>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                {instaPosts.map((post) => (
                  <a key={post.id} href={post.url} target="_blank" rel="noreferrer" className="aspect-square bg-[#050505] border border-[#333] rounded-lg overflow-hidden group relative">
                    <img src={post.imageUrl} alt={post.title} className="w-full h-full object-cover grayscale opacity-60 group-hover:grayscale-0 group-hover:opacity-100 transition-all duration-500" referrerPolicy="no-referrer" />
                    <div className="absolute inset-0 bg-brand-red/20 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center p-4 text-center">
                      <Instagram size={24} className="mb-2" />
                      <span className="text-[10px] font-bold uppercase tracking-widest">VIEW POST</span>
                    </div>
                  </a>
                ))}
                {instaPosts.length === 0 && (
                   <div className="col-span-full py-16 text-center text-gray-600 italic">게시물이 없습니다.</div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Gallery */}
      <section className="w-full py-10 px-6">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row justify-between items-center md:items-end mb-12 gap-4">
            <h2 className="text-5xl font-bold tracking-tighter text-center">GALLERY</h2>
            <div className="hidden md:block flex-1 h-px bg-[#222] mx-10 transform -translate-y-4"></div>
            <span className="text-xs text-brand-orange italic font-bold tracking-widest whitespace-nowrap">SHAMANIC ART</span>
          </div>
          
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
             {gallery.map((item) => (
               <div key={item.id} className="aspect-[4/5] bg-card-bg border border-[#333] rounded-lg overflow-hidden p-2 group">
                 <img src={item.imageUrl} alt="Gallery" className="w-full h-full object-cover filter brightness-75 group-hover:brightness-100 transition-all" referrerPolicy="no-referrer" />
               </div>
             ))}
          </div>
        </div>
      </section>

      {/* YouTube / Channels - Luxurious Redesign */}
      <section className="w-full py-10 px-6 bg-[#050505] border-y border-[#222]">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row gap-10 md:gap-20 items-center">
          <div className="flex-1 text-center md:text-left border-l-0 md:border-l border-brand-red md:pl-12">
             <div className="text-[10px] font-black tracking-[0.5em] text-brand-red mb-6 uppercase">Shamanic Cinema</div>
            <h2 className="text-4xl md:text-8xl font-black tracking-tighter mb-8 leading-none">THE<br/>LIVE<br/>YOUTUBE</h2>
             <p className="text-gray-400 text-lg leading-relaxed max-w-md mx-auto md:mx-0">
               백마장군이 직접 전하는 강렬한 신의 음성. <br/>
               유튜브 채널을 통해 생생한 영적 체험과 <br/>
               놀라운 공수의 현장을 직접 확인하십시오.
             </p>
          </div>
          <div className="flex-1 w-full flex flex-col gap-6">
            <a href="https://www.youtube.com/@horror_channel" target="_blank" className="relative group">
              <div className="absolute -inset-1 bg-gradient-to-r from-brand-red to-brand-orange rounded-lg blur opacity-20 group-hover:opacity-60 transition duration-1000"></div>
              <div className="relative flex items-center justify-between bg-black border border-[#222] p-6 md:p-10 rounded-lg transition-all group-hover:border-brand-red">
                <div>
                  <div className="text-[10px] font-black text-brand-red mb-2 tracking-[0.3em] uppercase">Channel 01</div>
                  <div className="flex flex-col">
                    <span className="text-xl md:text-2xl font-bold text-white tracking-tight">SOREUM CHANNEL (HORROR)</span>
                    <span className="text-xs text-gray-500 font-bold mt-1">1. 소름채널</span>
                  </div>
                </div>
                <Play size={32} className="text-brand-red group-hover:text-white transition-colors flex-shrink-0" fill="currentColor" />
              </div>
            </a>
            <a href="https://www.youtube.com/@whitehorse_shaman" target="_blank" className="relative group">
              <div className="absolute -inset-1 bg-gradient-to-r from-brand-orange to-white rounded-lg blur opacity-10 group-hover:opacity-40 transition duration-1000"></div>
              <div className="relative flex items-center justify-between bg-black border border-[#222] p-6 md:p-10 rounded-lg transition-all group-hover:border-white">
                <div>
                  <div className="text-[10px] font-black text-brand-orange mb-2 tracking-[0.3em] uppercase">Channel 02</div>
                  <div className="flex flex-col">
                    <span className="text-xl md:text-2xl font-bold text-white tracking-tight">WHITEHORSE OFFICIAL</span>
                    <span className="text-xs text-gray-500 font-bold mt-1">2. 서대문백마장군</span>
                  </div>
                </div>
                <Youtube size={32} className="text-white group-hover:text-brand-orange transition-colors flex-shrink-0" />
              </div>
            </a>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="w-full bg-body-bg py-10 px-6 border-t border-[#222]">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center md:items-start gap-12 text-center">
          <div className="max-w-md flex flex-col items-center">
            <h2 className="text-4xl font-bold text-brand-orange mb-6">서대문 천지신당<br/>백마장군</h2>
            <p className="text-gray-500 text-sm leading-relaxed mb-8">
              서울시 서대문구에 위치한 백마장군은 신의 뜻을 받들어 고민하는 모든 이들에게 명쾌한 답을 제시합니다.
            </p>
            <div className="flex flex-wrap gap-4 justify-center">
               <a href="https://blog.naver.com/general_whitehorse" target="_blank" className="text-[10px] font-bold text-gray-400 hover:text-white hover:border-white transition-all duration-300 border border-gray-800 px-4 py-2 rounded flex items-center gap-2 hover:bg-white/5">
                 BLOG
               </a>
               <a href="https://www.instagram.com/baegmajanggun/" target="_blank" className="text-[10px] font-bold text-gray-400 hover:text-white hover:border-white transition-all duration-300 border border-gray-800 px-4 py-2 rounded flex items-center gap-2 hover:bg-white/5">
                 INSTAGRAM
               </a>
               <a href="https://www.youtube.com/@whitehorse_shaman" target="_blank" className="text-[10px] font-bold text-gray-400 hover:text-white hover:border-white transition-all duration-300 border border-gray-800 px-4 py-2 rounded flex items-center gap-2 hover:bg-white/5">
                 YOUTUBE
               </a>
               <a href="https://talk.naver.com/ct/w424li?frm=mnmb&frm=nmb_detail#nafullscreen" target="_blank" className="text-[10px] font-bold text-brand-orange hover:text-white transition-all duration-300 border border-brand-orange/30 hover:border-brand-orange px-4 py-2 rounded flex items-center gap-2 hover:bg-brand-orange/5">
                 <MessageCircle size={12} /> 문의하기
               </a>
            </div>
          </div>
          <div className="flex flex-col items-center md:items-end">
             <div className="text-xs text-gray-500 mb-2 uppercase tracking-widest">Consultation</div>
             <div className="text-3xl md:text-4xl font-bold text-white mb-2">{PHONE_NUMBER}</div>
             <div className="text-brand-orange italic mb-6">예약 필수 · 오전 9:00 - 오후 9:00</div>
             <a 
               href="https://map.naver.com/p/entry/place/36655132?placePath=/information?additionalHeight=76&fromPanelNum=1&locale=ko&svcName=map_pcv5&timestamp=202605142338&from=map&fromPanelNum=1" 
               target="_blank" 
               className="inline-flex items-center gap-2 text-xs font-bold text-gray-400 hover:text-white transition-all duration-300 bg-[#0A0A0A] border border-[#222] hover:border-brand-orange px-6 py-3 rounded-full mb-8 transform hover:scale-105 active:scale-95"
             >
               <MapPin size={14} className="text-brand-red" /> 서대문구 천지신당 지도보기
             </a>
             <p className="text-[10px] text-gray-700 mt-12 mb-4">© 2024 SEODAEMUN BAEGMAJANGGUN. ALL RIGHTS RESERVED.</p>
             <div className="w-full flex justify-center md:justify-end">
               {user ? (
                  <Link to="/admin" className="text-[10px] text-gray-500 hover:text-white font-mono tracking-widest uppercase border-t border-white/5 pt-4">Dashboard Control Panel</Link>
               ) : (
                  <Link to="/admin" className="text-[10px] text-gray-800 hover:text-gray-500 font-mono tracking-widest uppercase border-t border-white/5 pt-4">Admin Security Access</Link>
               )}
             </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
