'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { supabase } from '../../lib/supabaseClient';
import styles from './page.module.css';

interface Ticket {
  id: string;
  product_category: string;
  issue_type: string;
  description: string;
  status: 'New' | 'In Progress' | 'Pending Parts' | 'Resolved' | 'Closed';
  warranty_card_number: string | null;
  rating: number | null;
  feedback_comment: string | null;
  created_at: string;
}

interface TicketEvent {
  id: string;
  ticket_id: string;
  actor_id: string | null;
  event_type: 'status_change' | 'comment' | 'creation' | 'feedback';
  content: string;
  created_at: string;
}

export default function UserDashboard() {
  const router = useRouter();
  const [session, setSession] = useState<{ id: string; email: string; fullName: string; phone?: string } | null>(null);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);

  // Feedback Modal State
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [rating, setRating] = useState<number>(5);
  const [comment, setComment] = useState('');
  const [submittingFeedback, setSubmittingFeedback] = useState(false);

  // Right-side Details & Chat Drawer State
  const [activeDetailTicket, setActiveDetailTicket] = useState<Ticket | null>(null);
  const [ticketEvents, setTicketEvents] = useState<TicketEvent[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(false);
  const [newChatMsg, setNewChatMsg] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);

  const chatEndRef = useRef<HTMLDivElement>(null);

  // Check auth session
  useEffect(() => {
    const storedSession = localStorage.getItem('user_session');
    if (!storedSession) {
      router.push('/');
    } else {
      setSession(JSON.parse(storedSession));
    }
  }, [router]);

  // Fetch user's tickets
  const fetchTickets = useCallback(async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from('tickets')
        .select('id, product_category, issue_type, description, status, warranty_card_number, rating, feedback_comment, created_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setTickets(data || []);
    } catch (err) {
      console.error('Error fetching tickets:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (session) {
      fetchTickets(session.id);
    }
  }, [session, fetchTickets]);

  // Fetch comments/events for the selected ticket
  const fetchTicketEvents = useCallback(async (ticketId: string) => {
    setLoadingEvents(true);
    try {
      const { data, error } = await supabase
        .from('ticket_events')
        .select('*')
        .eq('ticket_id', ticketId)
        .order('created_at', { ascending: true });

      if (error) throw error;
      setTicketEvents(data || []);
    } catch (err) {
      console.error('Error fetching ticket events:', err);
    } finally {
      setLoadingEvents(false);
    }
  }, []);

  useEffect(() => {
    if (activeDetailTicket) {
      fetchTicketEvents(activeDetailTicket.id);
    }
  }, [activeDetailTicket, fetchTicketEvents]);

  // Scroll chat window to bottom when new messages load
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [ticketEvents]);

  const handleLogout = () => {
    localStorage.removeItem('user_session');
    router.push('/');
  };

  const handleOpenFeedback = (e: React.MouseEvent, ticket: Ticket) => {
    e.stopPropagation(); // Stop card click from triggering drawer
    setSelectedTicket(ticket);
    setRating(5);
    setComment('');
  };

  const handleSubmitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket) return;

    setSubmittingFeedback(true);
    try {
      const { error } = await supabase
        .from('tickets')
        .update({
          rating,
          feedback_comment: comment.trim() || null,
        })
        .eq('id', selectedTicket.id);

      if (error) throw error;

      // Log event
      await supabase.from('ticket_events').insert({
        ticket_id: selectedTicket.id,
        actor_id: session?.id,
        event_type: 'feedback',
        content: `Customer submitted feedback: Rating ${rating}/5. Comment: "${comment.trim() || 'None'}"`,
      });

      // Refetch tickets
      if (session) {
        await fetchTickets(session.id);
      }
      setSelectedTicket(null);
      
      // Update drawer state if open
      if (activeDetailTicket && activeDetailTicket.id === selectedTicket.id) {
        setActiveDetailTicket(prev => prev ? { ...prev, rating, feedback_comment: comment.trim() || null } : null);
        await fetchTicketEvents(selectedTicket.id);
      }
    } catch (err) {
      console.error('Error submitting feedback:', err);
      alert('Failed to submit feedback. Please try again.');
    } finally {
      setSubmittingFeedback(false);
    }
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newChatMsg.trim() || !activeDetailTicket || !session) return;

    setSendingMsg(true);
    try {
      const { error } = await supabase
        .from('ticket_events')
        .insert({
          ticket_id: activeDetailTicket.id,
          actor_id: session.id,
          event_type: 'comment',
          content: newChatMsg.trim(),
        });

      if (error) throw error;

      setNewChatMsg('');
      await fetchTicketEvents(activeDetailTicket.id);
    } catch (err) {
      console.error('Error sending chat message:', err);
    } finally {
      setSendingMsg(false);
    }
  };

  if (!session) {
    return (
      <div className={styles.loadingScreen}>
        <div className={styles.spinner}></div>
        <p>Verifying session...</p>
      </div>
    );
  }

  return (
    <main className={styles.main}>
      {/* Dashboard Header */}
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
              />
            </div>
            <div className={styles.userInfo}>
              <div className={styles.userMeta}>
                <span className={styles.userName}>{session.fullName}</span>
                <span className={styles.userEmail}>{session.email}</span>
              </div>
              <button onClick={handleLogout} className={styles.logoutBtn}>
                Logout
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <section className={styles.content}>
        <div className={styles.container}>
          <div className={styles.welcomeRow}>
            <div>
              <h1 className={styles.title}>Complaint History</h1>
              <p className={styles.subtitle}>Track your submitted tickets and technical status in real-time. Click any card to chat with support agents.</p>
            </div>
            <button onClick={() => router.push('/')} className={styles.newTicketBtn}>
              + Lodge New Complaint
            </button>
          </div>

          {loading ? (
            <div className={styles.loadingContainer}>
              <div className={styles.spinner}></div>
              <p>Fetching your tickets...</p>
            </div>
          ) : tickets.length === 0 ? (
            <div className={styles.noTickets}>
              <span className={styles.noTicketsIcon}>🎫</span>
              <h3>No Tickets Found</h3>
              <p>You have not registered any complaints yet.</p>
              <button onClick={() => router.push('/')} className={styles.primaryBtn}>
                Submit Your First Ticket
              </button>
            </div>
          ) : (
            <div className={styles.ticketsGrid}>
              {tickets.map(ticket => (
                <div 
                  key={ticket.id} 
                  className={`${styles.ticketCard} ${activeDetailTicket?.id === ticket.id ? styles.activeCard : ''}`}
                  onClick={() => setActiveDetailTicket(ticket)}
                >
                  <div className={styles.cardHeader}>
                    <div className={styles.ticketId}>#{ticket.id}</div>
                    <span className={`${styles.statusBadge} ${styles[ticket.status.replace(' ', '')]}`}>
                      {ticket.status}
                    </span>
                  </div>

                  <div className={styles.cardBody}>
                    <div className={styles.metaGrid}>
                      <div>
                        <span className={styles.metaLabel}>Product Category</span>
                        <span className={styles.metaValue}>{ticket.product_category}</span>
                      </div>
                      <div>
                        <span className={styles.metaLabel}>Issue Type</span>
                        <span className={styles.metaValue}>{ticket.issue_type}</span>
                      </div>
                    </div>

                    {ticket.warranty_card_number && (
                      <div className={styles.warrantyRow}>
                        <span className={styles.metaLabel}>Warranty Card</span>
                        <span className={styles.metaValue}>{ticket.warranty_card_number}</span>
                      </div>
                    )}

                    <div className={styles.descriptionBlock}>
                      <span className={styles.metaLabel}>Description</span>
                      <p className={styles.ticketDescription}>{ticket.description}</p>
                    </div>

                    {/* Feedback Rating display block if available */}
                    {ticket.rating && (
                      <div className={styles.feedbackGivenBlock}>
                        <span className={styles.metaLabel}>Your Feedback</span>
                        <div className={styles.starsRow}>
                          <span className={styles.stars}>
                            {'★'.repeat(ticket.rating)}{'☆'.repeat(5 - ticket.rating)}
                          </span>
                          {ticket.feedback_comment && (
                            <span className={styles.commentText}>"{ticket.feedback_comment}"</span>
                          )}
                        </div>
                      </div>
                    )}

                    <div className={styles.dateBlock}>
                      Registered on {new Date(ticket.created_at).toLocaleDateString(undefined, {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      })}
                    </div>
                  </div>

                  {/* Feedback Action Footer */}
                  {ticket.status === 'Closed' && !ticket.rating && (
                    <div className={styles.cardFooter}>
                      <button 
                        onClick={(e) => handleOpenFeedback(e, ticket)} 
                        className={styles.feedbackBtn}
                      >
                        Rate Service & Close File
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Feedback modal */}
      {selectedTicket && (
        <div className={styles.modalOverlay}>
          <div className={styles.modal}>
            <button onClick={() => setSelectedTicket(null)} className={styles.modalClose}>×</button>
            <h3 className={styles.modalTitle}>Leave Feedback</h3>
            <p className={styles.modalSubtitle}>
              Please rate your service resolution for ticket <strong>#{selectedTicket.id}</strong>.
            </p>

            <form onSubmit={handleSubmitFeedback} className={styles.feedbackForm}>
              <div className={styles.ratingSelector}>
                <span className={styles.ratingLabel}>Rate your satisfaction:</span>
                <div className={styles.starRow}>
                  {[1, 2, 3, 4, 5].map(num => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setRating(num)}
                      className={`${styles.starButton} ${rating >= num ? styles.activeStar : ''}`}
                    >
                      ★
                    </button>
                  ))}
                </div>
                <span className={styles.ratingScore}>{rating} / 5 Stars</span>
              </div>

              <div className={styles.inputGroup}>
                <label className={styles.label}>Additional Comments (Optional)</label>
                <textarea
                  className={styles.textarea}
                  placeholder="Share your experience (e.g. prompt resolution, polite technician)..."
                  value={comment}
                  onChange={e => setComment(e.target.value)}
                  rows={3}
                  maxLength={250}
                />
              </div>

              <button 
                type="submit" 
                disabled={submittingFeedback}
                className={styles.submitBtn}
              >
                {submittingFeedback ? 'Submitting...' : 'Lock Feedback'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Right Side sliding Detail & Chat Drawer */}
      {activeDetailTicket && (
        <>
          <div 
            className={styles.drawerBackdrop} 
            onClick={() => setActiveDetailTicket(null)}
          />
          <div className={styles.drawer}>
            {/* Top 20% - Ticket Details Header */}
            <div className={styles.drawerHeader}>
              <button 
                onClick={() => setActiveDetailTicket(null)} 
                className={styles.drawerClose}
              >
                ×
              </button>
              
              <div className={styles.drawerHeaderTop}>
                <div>
                  <span className={styles.drawerTicketId}>Ticket #{activeDetailTicket.id}</span>
                  <h3 className={styles.drawerCustomerName}>{session.fullName}</h3>
                  <span className={styles.drawerCustomerPhone}>{session.phone || 'No phone registered'}</span>
                </div>
                <span className={`${styles.statusBadge} ${styles[activeDetailTicket.status.replace(' ', '')]}`}>
                  {activeDetailTicket.status}
                </span>
              </div>

              <div className={styles.drawerHeaderMeta}>
                <div>
                  <span className={styles.drawerMetaLabel}>Category</span>
                  <span className={styles.drawerMetaVal}>{activeDetailTicket.product_category}</span>
                </div>
                <div>
                  <span className={styles.drawerMetaLabel}>Issue</span>
                  <span className={styles.drawerMetaVal}>{activeDetailTicket.issue_type}</span>
                </div>
                {activeDetailTicket.warranty_card_number && (
                  <div>
                    <span className={styles.drawerMetaLabel}>Warranty Card</span>
                    <span className={styles.drawerMetaVal}>{activeDetailTicket.warranty_card_number}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Below 80% - Chat & Messages Area */}
            <div className={styles.drawerBody}>
              <div className={styles.chatHistory}>
                {loadingEvents ? (
                  <div className={styles.chatLoading}>
                    <div className={styles.spinner}></div>
                    <p>Loading messages...</p>
                  </div>
                ) : ticketEvents.length === 0 ? (
                  <div className={styles.chatEmpty}>
                    <p>No chat history available. Send a message to start conversation.</p>
                  </div>
                ) : (
                  ticketEvents.map((event) => {
                    if (event.event_type === 'comment') {
                      const isCustomer = event.actor_id === session.id;
                      return (
                        <div 
                          key={event.id} 
                          className={`${styles.chatBubbleContainer} ${isCustomer ? styles.bubbleCustomer : styles.bubbleAgent}`}
                        >
                          <div className={styles.chatBubble}>
                            <p className={styles.chatBubbleText}>{event.content}</p>
                            <span className={styles.chatBubbleTime}>
                              {new Date(event.created_at).toLocaleTimeString(undefined, {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                        </div>
                      );
                    } else {
                      // Render system logs (e.g. status changes, creation, feedback)
                      return (
                        <div key={event.id} className={styles.chatSystemEvent}>
                          <span className={styles.chatSystemText}>{event.content}</span>
                        </div>
                      );
                    }
                  })
                )}
                <div ref={chatEndRef} />
              </div>

              {/* Chat Input Bar */}
              <form onSubmit={handleSendChat} className={styles.chatInputForm}>
                <input
                  type="text"
                  placeholder="Type your message here..."
                  className={styles.chatInput}
                  value={newChatMsg}
                  onChange={(e) => setNewChatMsg(e.target.value)}
                  disabled={sendingMsg || activeDetailTicket.status === 'Closed'}
                />
                <button 
                  type="submit" 
                  className={styles.chatSendBtn}
                  disabled={sendingMsg || !newChatMsg.trim() || activeDetailTicket.status === 'Closed'}
                >
                  {sendingMsg ? 'Sending...' : 'Send'}
                </button>
              </form>
              
              {activeDetailTicket.status === 'Closed' && (
                <div className={styles.closedNotice}>
                  This ticket is closed. Chat is disabled.
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </main>
  );
}
