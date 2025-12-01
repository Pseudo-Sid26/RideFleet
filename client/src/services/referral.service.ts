import api from './api';

export interface ReferralData {
  referralCode: string;
  totalReferrals: number;
  totalEarnings: number;
  referralLink: string;
}

export interface ReferralStats {
  referralCode: string;
  stats: {
    totalReferrals: number;
    pending: number;
    completed: number;
    totalEarned: number;
    walletBalance: number;
  };
  referrals: Array<{
    _id: string;
    referredUser: {
      _id: string;
      profile: {
        firstName: string;
        lastName: string;
      };
      email: string;
      createdAt: string;
    };
    status: 'pending' | 'completed' | 'expired';
    reward: number;
    credited: boolean;
    date: string;
    completedAt?: string;
  }>;
}

export interface WalletData {
  balance: number;
  transactions: Array<{
    amount: number;
    type: 'credit' | 'debit';
    description: string;
    date: string;
  }>;
}

export interface ValidateCodeResponse {
  valid: boolean;
  message?: string;
  data?: {
    referrerName: string;
    welcomeBonus: number;
  };
}

class ReferralService {
  // Get user's referral code
  async getReferralCode(): Promise<{ success: boolean; data: ReferralData }> {
    const response = await api.get('/referrals/code');
    return response.data;
  }

  // Get referral statistics
  async getReferralStats(): Promise<{ success: boolean; data: ReferralStats }> {
    const response = await api.get('/referrals/stats');
    return response.data;
  }

  // Validate a referral code (public endpoint)
  async validateCode(code: string): Promise<{ success: boolean } & ValidateCodeResponse> {
    const response = await api.get(`/referrals/validate/${code}`);
    return response.data;
  }

  // Apply referral code
  async applyReferralCode(referralCode: string): Promise<{
    success: boolean;
    message: string;
    data: {
      welcomeBonus: number;
      walletBalance: number;
    };
  }> {
    const response = await api.post('/referrals/apply', { referralCode });
    return response.data;
  }

  // Get wallet balance and transactions
  async getWallet(): Promise<{ success: boolean; data: WalletData }> {
    const response = await api.get('/referrals/wallet');
    return response.data;
  }

  // Use wallet balance
  async useWalletBalance(
    amount: number,
    bookingId?: string
  ): Promise<{
    success: boolean;
    message: string;
    data: {
      amountUsed: number;
      newBalance: number;
    };
  }> {
    const response = await api.post('/referrals/wallet/use', { amount, bookingId });
    return response.data;
  }

  // Generate share message
  getShareMessage(referralCode: string, referrerName: string): string {
    const link = `${window.location.origin}/register?ref=${referralCode}`;
    return `Hi! Join RideFleet using my referral code ${referralCode} and get ₹50 bonus on signup! Book cars for trips across India. Sign up here: ${link}`;
  }

  // Share via WhatsApp
  shareViaWhatsApp(referralCode: string, referrerName: string): void {
    const message = encodeURIComponent(this.getShareMessage(referralCode, referrerName));
    window.open(`https://wa.me/?text=${message}`, '_blank');
  }

  // Copy referral link
  async copyReferralLink(referralCode: string): Promise<boolean> {
    const link = `${window.location.origin}/register?ref=${referralCode}`;
    try {
      await navigator.clipboard.writeText(link);
      return true;
    } catch {
      // Fallback for older browsers
      const textArea = document.createElement('textarea');
      textArea.value = link;
      document.body.appendChild(textArea);
      textArea.select();
      const success = document.execCommand('copy');
      document.body.removeChild(textArea);
      return success;
    }
  }
}

export const referralService = new ReferralService();
