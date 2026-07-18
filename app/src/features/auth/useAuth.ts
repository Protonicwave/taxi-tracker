import { useContext } from 'react';
import { AuthContext, type AuthContextValue } from './auth-context';

/** Access the current auth session. Must be used within an {@link AuthProvider}. */
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (context === null) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
