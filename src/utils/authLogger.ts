/**
 * Authentication Logger Utility
 * Provides structured logging for authentication events and errors
 */

export type AuthEventType =
  | 'SIGNUP_START'
  | 'SIGNUP_SUCCESS'
  | 'SIGNUP_ERROR'
  | 'SIGNIN_START'
  | 'SIGNIN_SUCCESS'
  | 'SIGNIN_ERROR'
  | 'SIGNOUT_START'
  | 'SIGNOUT_SUCCESS'
  | 'SIGNOUT_ERROR'
  | 'PROFILE_FETCH_START'
  | 'PROFILE_FETCH_SUCCESS'
  | 'PROFILE_FETCH_ERROR'
  | 'PROFILE_CREATE_START'
  | 'PROFILE_CREATE_SUCCESS'
  | 'PROFILE_CREATE_ERROR'
  | 'PROFILE_UPDATE_START'
  | 'PROFILE_UPDATE_SUCCESS'
  | 'PROFILE_UPDATE_ERROR'
  | 'SESSION_RESTORED'
  | 'SESSION_EXPIRED'
  | 'SESSION_ERROR'
  | 'AUTH_STATE_CHANGE';

interface AuthLogEntry {
  timestamp: string;
  event: AuthEventType;
  userId?: string;
  email?: string;
  message: string;
  details?: any;
  error?: {
    message: string;
    code?: string;
    status?: number;
  };
}

class AuthLogger {
  private logs: AuthLogEntry[] = [];
  private maxLogs = 100;

  log(event: AuthEventType, message: string, data?: {
    userId?: string;
    email?: string;
    details?: any;
    error?: any;
  }) {
    const entry: AuthLogEntry = {
      timestamp: new Date().toISOString(),
      event,
      message,
      ...data
    };

    // Parse error if provided
    if (data?.error) {
      entry.error = {
        message: data.error.message || String(data.error),
        code: data.error.code,
        status: data.error.status
      };
    }

    this.logs.push(entry);

    // Keep only last N logs
    if (this.logs.length > this.maxLogs) {
      this.logs = this.logs.slice(-this.maxLogs);
    }

    // Console output with emoji indicators
    const emoji = this.getEmoji(event);
    const logStyle = this.getLogStyle(event);

    console.log(
      `%c${emoji} [AUTH] ${event}`,
      logStyle,
      message,
      data?.details || ''
    );

    if (data?.error) {
      console.error('  └─ Error:', data.error);
    }
  }

  private getEmoji(event: AuthEventType): string {
    if (event.includes('ERROR')) return '❌';
    if (event.includes('SUCCESS')) return '✅';
    if (event.includes('START')) return '🔄';
    if (event.includes('RESTORED')) return '♻️';
    if (event.includes('EXPIRED')) return '⏰';
    return '📝';
  }

  private getLogStyle(event: AuthEventType): string {
    if (event.includes('ERROR')) return 'color: #dc2626; font-weight: bold';
    if (event.includes('SUCCESS')) return 'color: #16a34a; font-weight: bold';
    if (event.includes('START')) return 'color: #2563eb; font-weight: bold';
    return 'color: #64748b; font-weight: bold';
  }

  getLogs(): AuthLogEntry[] {
    return [...this.logs];
  }

  getRecentErrors(count = 10): AuthLogEntry[] {
    return this.logs
      .filter(log => log.event.includes('ERROR'))
      .slice(-count);
  }

  getEventsByType(event: AuthEventType): AuthLogEntry[] {
    return this.logs.filter(log => log.event === event);
  }

  clear() {
    this.logs = [];
    console.log('%c🧹 [AUTH] Logs cleared', 'color: #6366f1; font-weight: bold');
  }

  exportLogs(): string {
    return JSON.stringify(this.logs, null, 2);
  }

  getStats() {
    const stats = {
      total: this.logs.length,
      errors: this.logs.filter(log => log.event.includes('ERROR')).length,
      successes: this.logs.filter(log => log.event.includes('SUCCESS')).length,
      signups: this.logs.filter(log => log.event.includes('SIGNUP')).length,
      signins: this.logs.filter(log => log.event.includes('SIGNIN')).length,
      signouts: this.logs.filter(log => log.event.includes('SIGNOUT')).length
    };

    return stats;
  }
}

export const authLogger = new AuthLogger();

/**
 * Helper function to extract useful error information
 */
export function parseAuthError(error: any): {
  message: string;
  code?: string;
  status?: number;
  hint?: string;
} {
  if (!error) {
    return { message: 'Unknown error occurred' };
  }

  const result: any = {
    message: error.message || String(error),
    code: error.code,
    status: error.status
  };

  // Add helpful hints based on error type
  if (error.message?.includes('user already registered')) {
    result.hint = 'This email is already in use. Try signing in instead.';
  } else if (error.message?.includes('email not confirmed')) {
    result.hint = 'Please check your email and click the confirmation link.';
  } else if (error.message?.includes('invalid login credentials')) {
    result.hint = 'Please check your email and password.';
  } else if (error.code === '23505') {
    result.hint = 'Unique constraint violation - this record already exists.';
  } else if (error.status === 429) {
    result.hint = 'Too many requests. Please wait a moment and try again.';
  } else if (error.status >= 500) {
    result.hint = 'Server error. Please try again later.';
  }

  return result;
}
