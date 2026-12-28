export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  photoUrl?: string;
  phone?: string;
  provider: 'google' | 'manual' | 'anonymous';
  isAnonymous: boolean;
  role?: 'admin' | 'user';
  createdAt: string;
}

export interface SharedShelfItem {
  id: string;
  name: string;
  ownerId: string;
  ownerName?: string;
}

export interface SharedShelvesSummary {
  total: number;
  shelves: SharedShelfItem[];
}
