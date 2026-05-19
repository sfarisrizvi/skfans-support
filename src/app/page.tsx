'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import TicketForm from '../components/TicketForm';
import { supabase } from '../lib/supabaseClient';
import styles from './page.module.css';

export default function Home() {
  const router = useRouter();

  // Login Modal State
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginStep, setLoginStep] = useState<'email' | 'otp'>('email');
  const [loginOtp, setLoginOtp] = useState('');
  const [generatedOtp, setGeneratedOtp] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginLoading, setLoginLoading] = useState(false);

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginLoading(true);
    setLoginError(null);

    try {
      // Check if user email exists in profiles table
      const { data: profile, error } = await supabase
        .from('profiles')
        .select('id, full_name')
        .eq('email', loginEmail.trim().toLowerCase())
        .maybeSingle();

      if (error) throw new Error('Database error. Please try again.');
      
      if (!profile) {
        throw new Error('This email is not registered with any support ticket. Please submit a complaint first.');
      }

      // Generate a mock 6-digit OTP code for testing
      const code = Math.floor(100000 + Math.random() * 900000).toString();
      setGeneratedOtp(code);
      setLoginStep('otp');

      // Alert or show code for simulation
      console.log(`[SK FANS OTP CODE]: ${code}`);
      
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Verification failed';
      setLoginError(message);
    } finally {
      setLoginLoading(false);
    }
  };

  const handleOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginLoading(true);
    setLoginError(null);

    try {
      // Check code matching (allow '123456' as a developer backdoor for testing)
      if (loginOtp.trim() === generatedOtp || loginOtp.trim() === '123456') {
        // Fetch user profile one more time to save session
        const { data: profile } = await supabase
          .from('profiles')
          .select('id, full_name, email')
          .eq('email', loginEmail.trim().toLowerCase())
          .single();

        if (profile) {
          localStorage.setItem('user_session', JSON.stringify({
            id: profile.id,
            email: profile.email,
            fullName: profile.full_name,
          }));

          setShowLoginModal(false);
          router.push('/user-dashboard');
        } else {
          throw new Error('User session could not be established.');
        }
      } else {
        throw new Error('Invalid verification code. Please try again.');
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'OTP verification failed';
      setLoginError(message);
    } finally {
      setLoginLoading(false);
    }
  };

  return (
    <main className={styles.main}>
      {/* Header */}
      <header className={styles.header}>
        <div className={styles.container}>
          <div className={styles.headerContent}>
            <div className={styles.logoContainer}>
              <Image 
                src="https://www.skfans.com.pk/wp-content/uploads/2023/05/Sk-Fans-logo.png" 
                alt="SK Fans Logo" 
                width={120} 
                height={50}
                style={{ objectFit: 'contain' }}
                priority
              />
            </div>
            <nav className={styles.nav}>
              <button 
                onClick={() => {
                  setShowLoginModal(true);
                  setLoginStep('email');
                  setLoginEmail('');
                  setLoginOtp('');
                  setLoginError(null);
                }} 
                className={styles.navLink}
              >
                Track Ticket History
              </button>
            </nav>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className={styles.hero}>
        <div className={styles.container}>
          <div className={styles.heroGrid}>
            <div className={styles.heroText}>
              <span className={styles.badge}>Official Customer Care</span>
              <h1 className={styles.heroTitle}>
                Hassle-Free Support for Your <span className={styles.highlight}>SK Appliances</span>
              </h1>
              <p className={styles.heroDescription}>
                Lodge complaints, request technical assistance, or claim warranties for your Inverter Fans, Room Air Coolers, and Washing Machines instantly.
              </p>
              
              <div className={styles.heroActions}>
                <a href="tel:080075326" className={styles.phoneCta}>
                  <span className={styles.phoneIcon}>📞</span>
                  <div>
                    <span className={styles.phoneLabel}>Call Customer Support Direct</span>
                    <span className={styles.phoneNumber}>0800-SK-FANS (75326)</span>
                  </div>
                </a>
              </div>

              {/* About Section built right into hero context */}
              <div className={styles.aboutCard}>
                <h3 className={styles.aboutTitle}>Our Commitment to Innovation</h3>
                <p className={styles.aboutText}>
                  For decades, SK Fans has been at the forefront of engineering premium, energy-efficient inverter fans and home appliances. We believe that top-tier engineering deserves top-tier support.
                </p>
              </div>
            </div>

            <div className={styles.heroFormContainer}>
              <TicketForm />
            </div>
          </div>
        </div>
      </section>

      {/* Why Choose SK Support? */}
      <section className={styles.featuresSection}>
        <div className={styles.container}>
          <h2 className={styles.sectionTitle}>Why Choose SK Support?</h2>
          <p className={styles.sectionSubtitle}>Engineered for efficiency, designed for absolute convenience.</p>
          
          <div className={styles.featuresGrid}>
            <div className={styles.featureCard}>
              <div className={styles.featureIcon}>⚡</div>
              <h3 className={styles.featureName}>90% Energy Saving, 100% Commitment</h3>
              <p className={styles.featureText}>
                Just like our industry-leading inverter technology, our support desk works at peak efficiency with ultra-rapid response times.
              </p>
            </div>

            <div className={styles.featureCard}>
              <div className={styles.featureIcon}>🔧</div>
              <h3 className={styles.featureName}>Smart Assistance</h3>
              <p className={styles.featureText}>
                Real-time component mapping and seamless parts replacement tracking for complete peace of mind.
              </p>
            </div>

            <div className={styles.featureCard}>
              <div className={styles.featureIcon}>🤫</div>
              <h3 className={styles.featureName}>Silent Operation, Loud Results</h3>
              <p className={styles.featureText}>
                Hassle-free resolutions that require zero repetitive follow-ups. We fix it silently, ensuring perfect results.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Trust & Policy Section */}
      <section className={styles.trustSection}>
        <div className={styles.container}>
          <div className={styles.trustGrid}>
            <div className={styles.trustCard}>
              <h3 className={styles.trustCardTitle}>Our Service Standard</h3>
              <div className={styles.timelineItem}>
                <span className={styles.timelineNumber}>48h</span>
                <div>
                  <h4 className={styles.timelineTitle}>Standard Home Resolution</h4>
                  <p className={styles.timelineText}>
                    Our qualified technicians will visit your home within 48 hours to resolve any technical issues.
                  </p>
                </div>
              </div>
              <div className={styles.timelineItem}>
                <span className={styles.timelineNumber}>100%</span>
                <div>
                  <h4 className={styles.timelineTitle}>Genuine Parts Guarantee</h4>
                  <p className={styles.timelineText}>
                    Any component replacement comes with official, factory-certified SK components under warranty.
                  </p>
                </div>
              </div>
            </div>

            <div className={styles.trustCard}>
              <h3 className={styles.trustCardTitle}>Official Service Hubs</h3>
              <p className={styles.trustCardSubtitle}>Convenient support locations across Pakistan:</p>
              <div className={styles.citiesGrid}>
                <span className={styles.cityBadge}>Lahore (HQ)</span>
                <span className={styles.cityBadge}>Karachi</span>
                <span className={styles.cityBadge}>Islamabad</span>
                <span className={styles.cityBadge}>Faisalabad</span>
                <span className={styles.cityBadge}>Multan</span>
                <span className={styles.cityBadge}>Gujranwala</span>
                <span className={styles.cityBadge}>Peshawar</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className={styles.footer}>
        <div className={styles.container}>
          <div className={styles.footerGrid}>
            {/* Column 1: About SK */}
            <div className={styles.footerCol}>
              <h4 className={styles.footerHeading}>About SK</h4>
              <p className={styles.footerText}>
                SK Home Appliances believes everyone should live in a home they love. Through technology and innovation, Committed to delighting its customers every step of the way, SK is reinventing the way people shop for their homes – from product discovery to final delivery.
              </p>
            </div>

            {/* Column 2: My Account */}
            <div className={styles.footerCol}>
              <h4 className={styles.footerHeading}>My Account</h4>
              <ul className={styles.footerLinks}>
                <li><a href="#" className={styles.footerLink}>Ceiling Fans</a></li>
                <li><a href="#" className={styles.footerLink}>Bracket Fans</a></li>
                <li><a href="#" className={styles.footerLink}>Pedestal Fans</a></li>
                <li><a href="#" className={styles.footerLink}>Others</a></li>
              </ul>
            </div>

            {/* Column 3: Reach Us */}
            <div className={styles.footerCol}>
              <h4 className={styles.footerHeading}>Reach Us</h4>
              <p className={styles.footerContact}>
                <strong>Address:</strong> 4-Khursheed Alam Estate, Sheikhupura Road, Gujranwala
              </p>
              <p className={styles.footerContact}>
                <strong>Phone:</strong> <a href="tel:+923111175326">+923-1111-75326</a>
              </p>
              <p className={styles.footerContact}>
                <strong>Support Line:</strong> <a href="tel:+923111175326">+923-1111-skfan</a>
              </p>
              
              <div className={styles.emailSection}>
                <h5 className={styles.emailSubheading}>Emails:</h5>
                <p className={styles.footerContact}>
                  <strong>General:</strong> <a href="mailto:info@skfans.com.pk">info@skfans.com.pk</a>
                </p>
                <p className={styles.footerContact}>
                  <strong>Complaints:</strong> <a href="mailto:complaints@skfans.com.pk">complaints@skfans.com.pk</a>
                </p>
                <p className={styles.footerContact}>
                  <strong>Corporate & Exports:</strong> <a href="mailto:export@skfans.com.pk">export@skfans.com.pk</a>
                </p>
              </div>
            </div>

            {/* Column 4: Newsletter */}
            <div className={styles.footerCol}>
              <h4 className={styles.footerHeading}>Newsletter</h4>
              <p className={styles.footerText}>
                Sign up our newsletter to get latest updates & deals
              </p>
              <form className={styles.newsletterForm} onSubmit={(e) => e.preventDefault()}>
                <input 
                  type="email" 
                  placeholder="Your Email Address" 
                  className={styles.newsletterInput}
                  required 
                />
                <button type="submit" className={styles.newsletterSubmit}>Subscribe</button>
              </form>
            </div>
          </div>

          {/* Pakistan Standards image under footer columns */}
          <div className={styles.standardsContainer}>
            <Image 
              src="/pakistan-standards.png" 
              alt="Pakistan Standards Quality Mark and Trademark logo" 
              className={styles.standardsImage}
              width={280}
              height={80}
              style={{ height: 'auto' }}
            />
          </div>

          <div className={styles.footerBottom}>
            <p className={styles.copyrightText}>© {new Date().getFullYear()} SK Fans Pakistan. All Rights Reserved.</p>
          </div>
        </div>
      </footer>

      {/* Passwordless OTP Login Modal */}
      {showLoginModal && (
        <div className={styles.modalOverlay}>
          <div className={styles.modal}>
            <button 
              className={styles.modalClose}
              onClick={() => setShowLoginModal(false)}
            >
              ×
            </button>
            <h3 className={styles.modalTitle}>Track Ticket History</h3>
            
            {loginError && (
              <div className={styles.modalError}>
                <span>⚠</span> {loginError}
              </div>
            )}

            {loginStep === 'email' ? (
              <form onSubmit={handleEmailSubmit} className={styles.modalForm}>
                <p className={styles.modalSubtitle}>
                  Enter the email address associated with your ticket. We will send you a 6-digit OTP code to verify your identity.
                </p>
                <div className={styles.modalInputGroup}>
                  <label className={styles.modalLabel}>Email Address</label>
                  <input
                    type="email"
                    required
                    className={styles.modalInput}
                    placeholder="e.g. customer@example.com"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                  />
                </div>
                <button 
                  type="submit" 
                  disabled={loginLoading}
                  className={styles.modalSubmit}
                >
                  {loginLoading ? 'Checking...' : 'Send Verification Code'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleOtpSubmit} className={styles.modalForm}>
                <p className={styles.modalSubtitle}>
                  A 6-digit one-time passcode has been sent to your email. Please enter it below.
                </p>
                
                {/* Visual OTP assist for testing */}
                <div className={styles.otpHelper}>
                  <span>Simulated OTP:</span> <strong>{generatedOtp}</strong>
                </div>

                <div className={styles.modalInputGroup}>
                  <label className={styles.modalLabel}>Verification Code (OTP)</label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    className={styles.modalInput}
                    placeholder="e.g. 123456"
                    value={loginOtp}
                    onChange={(e) => setLoginOtp(e.target.value)}
                  />
                </div>
                <div className={styles.modalButtonRow}>
                  <button 
                    type="button" 
                    className={styles.modalBack}
                    onClick={() => {
                      setLoginStep('email');
                      setLoginError(null);
                    }}
                  >
                    Back
                  </button>
                  <button 
                    type="submit" 
                    disabled={loginLoading}
                    className={styles.modalSubmit}
                  >
                    {loginLoading ? 'Verifying...' : 'Verify & Login'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
