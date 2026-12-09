import { Timestamp } from 'firebase/firestore';

export interface BlogPost {
  id?: string;
  title: string;
  url: string;
  createdAt?: Timestamp;
  pubDate?: string;
  thumbnail?: string;
}

export interface InstagramPost {
  id?: string;
  title: string;
  url: string;
  imageUrl: string;
  createdAt: Timestamp;
}

export interface Notice {
  id?: string;
  content: string;
  createdAt: Timestamp;
}

export interface GalleryItem {
  id?: string;
  imageUrl: string;
  createdAt: Timestamp;
}

export interface AppConfig {
  id?: string;
  imageUrl: string;
  type: 'main_image' | 'app_icon';
  updatedAt: Timestamp;
}

export interface Admin {
  id?: string;
  email: string;
}
