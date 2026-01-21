import { supabase } from '../lib/supabase';
import { User, Session, AuthError } from '@supabase/supabase-js';

export interface SignInCredentials {
  email: string;
  password: string;
}

export interface SignUpCredentials {
  email: string;
  password: string;
  companyName: string;
  customerName: string;
}

export interface AuthResponse {
  user: User | null;
  session: Session | null;
  emailConfirmationRequired?: boolean;
}

export interface PasswordResetRequest {
  email: string;
  redirectUrl?: string;
}

class AuthenticationService {
  private readonly MIN_PASSWORD_LENGTH = 6;
  private readonly EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  validateEmail(email: string): { valid: boolean; error?: string } {
    if (!email || !email.trim()) {
      return { valid: false, error: 'Email is required' };
    }

    const trimmedEmail = email.trim();
    if (!this.EMAIL_REGEX.test(trimmedEmail)) {
      return { valid: false, error: 'Please enter a valid email address' };
    }

    return { valid: true };
  }

  validatePassword(password: string): { valid: boolean; error?: string } {
    if (!password) {
      return { valid: false, error: 'Password is required' };
    }

    if (password.length < this.MIN_PASSWORD_LENGTH) {
      return { valid: false, error: `Password must be at least ${this.MIN_PASSWORD_LENGTH} characters long` };
    }

    return { valid: true };
  }

  validateSignUpData(credentials: SignUpCredentials): { valid: boolean; error?: string } {
    const emailValidation = this.validateEmail(credentials.email);
    if (!emailValidation.valid) {
      return emailValidation;
    }

    const passwordValidation = this.validatePassword(credentials.password);
    if (!passwordValidation.valid) {
      return passwordValidation;
    }

    if (!credentials.companyName || !credentials.companyName.trim()) {
      return { valid: false, error: 'Company name is required' };
    }

    if (!credentials.customerName || !credentials.customerName.trim()) {
      return { valid: false, error: 'Customer name is required' };
    }

    return { valid: true };
  }

  parseAuthError(error: any): string {
    if (!error) return 'An unknown error occurred';

    const errorMessage = error.message?.toLowerCase() || '';
    const errorCode = error.code?.toLowerCase() || '';
    const errorStatus = error.status;

    if (errorMessage.includes('invalid login credentials') || errorMessage.includes('invalid credentials')) {
      return 'Invalid email or password';
    }

    if (errorMessage.includes('email not confirmed')) {
      return 'Please verify your email address before signing in';
    }

    if (errorMessage.includes('user already registered') || errorCode === '23505' || errorStatus === 422) {
      return 'This email is already registered';
    }

    if (errorMessage.includes('invalid email') || errorMessage.includes('invalid request')) {
      return 'Please enter a valid email address';
    }

    if (errorStatus === 400) {
      return 'Invalid request. Please check your information';
    }

    if (errorStatus === 429) {
      return 'Too many attempts. Please try again later';
    }

    if (errorStatus >= 500) {
      return 'Server error. Please try again later';
    }

    if (error.message) {
      return error.message;
    }

    return 'An unexpected error occurred. Please try again';
  }

  async signIn(credentials: SignInCredentials): Promise<AuthResponse> {
    const emailValidation = this.validateEmail(credentials.email);
    if (!emailValidation.valid) {
      throw new Error(emailValidation.error);
    }

    const passwordValidation = this.validatePassword(credentials.password);
    if (!passwordValidation.valid) {
      throw new Error(passwordValidation.error);
    }

    const trimmedEmail = credentials.email.trim().toLowerCase();

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password: credentials.password,
      });

      if (error) {
        throw new Error(this.parseAuthError(error));
      }

      if (!data.user || !data.session) {
        throw new Error('Authentication failed. Please try again');
      }

      return {
        user: data.user,
        session: data.session,
      };
    } catch (error) {
      console.error('Sign in error:', error);
      throw error;
    }
  }

  async signUp(credentials: SignUpCredentials): Promise<AuthResponse> {
    const validation = this.validateSignUpData(credentials);
    if (!validation.valid) {
      throw new Error(validation.error);
    }

    const trimmedEmail = credentials.email.trim().toLowerCase();
    const trimmedCompanyName = credentials.companyName.trim();
    const trimmedCustomerName = credentials.customerName.trim();

    try {
      const { data, error } = await supabase.auth.signUp({
        email: trimmedEmail,
        password: credentials.password,
        options: {
          data: {
            company_name: trimmedCompanyName,
            customer_name: trimmedCustomerName,
          },
        },
      });

      if (error) {
        throw new Error(this.parseAuthError(error));
      }

      if (!data.user) {
        throw new Error('Failed to create account. Please try again');
      }

      const emailConfirmationRequired = !data.session && data.user?.identities?.length === 0;

      if (data.user && data.session) {
        await this.waitForProfileCreation(data.user.id);

        const { data: profileData, error: profileFetchError } = await supabase
          .from('profiles')
          .select('company_name, customer_name')
          .eq('id', data.user.id)
          .maybeSingle();

        if (profileFetchError) {
          console.warn('Failed to fetch profile after creation:', profileFetchError);
        }

        const needsUpdate = !profileData?.company_name || !profileData?.customer_name;

        if (needsUpdate) {
          console.log('Profile data missing, updating with signup data:', {
            company_name: trimmedCompanyName,
            customer_name: trimmedCustomerName,
          });

          const { error: profileError } = await supabase
            .from('profiles')
            .update({
              company_name: trimmedCompanyName,
              customer_name: trimmedCustomerName,
            })
            .eq('id', data.user.id);

          if (profileError) {
            console.error('Failed to update profile:', profileError);
            throw new Error('Failed to complete profile setup. Please update your profile in account settings.');
          }
        } else {
          console.log('Profile already has company and customer data from trigger');
        }
      }

      return {
        user: data.user,
        session: data.session,
        emailConfirmationRequired,
      };
    } catch (error) {
      console.error('Sign up error:', error);
      throw error;
    }
  }

  private async waitForProfileCreation(userId: string, maxAttempts: number = 5): Promise<void> {
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      await new Promise(resolve => setTimeout(resolve, 500));

      const { data } = await supabase
        .from('profiles')
        .select('id')
        .eq('id', userId)
        .maybeSingle();

      if (data) {
        return;
      }

      if (attempt === maxAttempts) {
        throw new Error('Profile creation timed out. Please contact support');
      }
    }
  }

  async signOut(): Promise<void> {
    try {
      const { error } = await supabase.auth.signOut();

      if (error) {
        console.error('Sign out error:', error);
        throw new Error(this.parseAuthError(error));
      }
    } catch (error) {
      console.error('Sign out error:', error);
      throw error;
    }
  }

  async resetPassword(request: PasswordResetRequest): Promise<void> {
    const emailValidation = this.validateEmail(request.email);
    if (!emailValidation.valid) {
      throw new Error(emailValidation.error);
    }

    const trimmedEmail = request.email.trim().toLowerCase();

    const productionUrl = import.meta.env.VITE_PRODUCTION_URL || 'https://trade.megamerchbranding.co.uk';
    const isLocalhost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';

    const redirectUrl = request.redirectUrl || (
      isLocalhost
        ? `${productionUrl}/reset-password`
        : `${window.location.origin}/reset-password`
    );

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(trimmedEmail, {
        redirectTo: redirectUrl,
      });

      if (error) {
        throw new Error(this.parseAuthError(error));
      }
    } catch (error) {
      console.error('Password reset error:', error);
      throw error;
    }
  }

  async updatePassword(newPassword: string): Promise<void> {
    const passwordValidation = this.validatePassword(newPassword);
    if (!passwordValidation.valid) {
      throw new Error(passwordValidation.error);
    }

    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (error) {
        throw new Error(this.parseAuthError(error));
      }
    } catch (error) {
      console.error('Password update error:', error);
      throw error;
    }
  }

  async getCurrentSession(): Promise<Session | null> {
    try {
      const { data: { session }, error } = await supabase.auth.getSession();

      if (error) {
        console.error('Get session error:', error);
        return null;
      }

      return session;
    } catch (error) {
      console.error('Get session error:', error);
      return null;
    }
  }

  async getCurrentUser(): Promise<User | null> {
    const session = await this.getCurrentSession();
    return session?.user || null;
  }

  onAuthStateChange(callback: (event: string, session: Session | null) => void) {
    return supabase.auth.onAuthStateChange((event, session) => {
      callback(event, session);
    });
  }
}

export const authService = new AuthenticationService();
