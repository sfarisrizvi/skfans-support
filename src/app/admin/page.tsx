'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { supabase } from '../../lib/supabaseClient';
import styles from './page.module.css';

export default function AdminLogin() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    // Hardcoded credentials as requested by user
    const ADMIN_EMAIL = 'admin@skfans.com';
    const ADMIN_PASSWORD = 'AdminPassword123!';

    try {
      if (email.trim().toLowerCase() === ADMIN_EMAIL && password === ADMIN_PASSWORD) {
        // Fetch admin profile to get correct UUID
        const { data: profile, error: dbError } = await supabase
          .from('profiles')
          .select('id, full_name, email, role')
          .eq('email', ADMIN_EMAIL)
          .single();

        if (dbError) throw new Error('Database connection failed. Please ensure schema is populated.');

        if (!profile || profile.role !== 'admin') {
          throw new Error('Access denied: Profile not registered as Administrator.');
        }

        // Save session in local storage
        localStorage.setItem('admin_session', JSON.stringify({
          id: profile.id,
          email: profile.email,
          fullName: profile.full_name,
          role: profile.role,
        }));

        router.push('/admin-dashboard');
      } else {
        throw new Error('Invalid email or password. Please try again.');
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'An error occurred during login';
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className={styles.main}>
      <div className={styles.loginCard}>
        <div className={styles.logoContainer}>
          <Image 
            src="https://www.skfans.com.pk/wp-content/uploads/2023/05/Sk-Fans-logo.png" 
            alt="SK Fans Logo" 
            width={160} 
            height={60}
            style={{ objectFit: 'contain' }}
            priority
          />
        </div>
        
        <h2 className={styles.title}>Admin Portal</h2>
        <p className={styles.subtitle}>Log in to manage tickets, assign technicians, and track metrics.</p>

        {error && (
          <div className={styles.errorAlert}>
            <span>⚠</span> {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className={styles.form}>
          <div className={styles.inputGroup}>
            <label className={styles.label}>Email Address</label>
            <input
              type="email"
              required
              className={styles.input}
              placeholder="admin@skfans.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className={styles.inputGroup}>
            <label className={styles.label}>Password</label>
            <input
              type="password"
              required
              className={styles.input}
              placeholder="••••••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <button type="submit" disabled={loading} className={styles.submitBtn}>
            {loading ? 'Logging in...' : 'Sign In as Admin'}
          </button>
        </form>
      </div>
    </main>
  );
}
