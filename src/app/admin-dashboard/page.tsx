'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { supabase } from '../../lib/supabaseClient';
import styles from './page.module.css';

interface Profile {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
}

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
  profiles: Profile | null;
}

interface TicketEvent {
  id: string;
  ticket_id: string;
  actor_id: string | null;
  event_type: 'status_change' | 'comment' | 'creation' | 'feedback';
  content: string;
  created_at: string;
}

export default function AdminDashboard() {
  const router = useRouter();
  const [session] = useState<{ id: string; email: string; fullName: string; role: string } | null>(() => {
    if (typeof window !== 'undefined') {
      const storedSession = localStorage.getItem('admin_session');
      if (storedSession) {
        const parsed = JSON.parse(storedSession);
        if (parsed.role === 'admin') return parsed;
      }
    }
    return null;
  });
  
  // Dashboard state
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  
  // Detail Drawer State
  const [activeTicket, setActiveTicket] = useState<Ticket | null>(null);
  const [ticketEvents, setTicketEvents] = useState<TicketEvent[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(false);
  const [newChatMsg, setNewChatMsg] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const chatEndRef = useRef<HTMLDivElement>(null);

  // Check auth session
  useEffect(() => {
    if (!session) {
      router.push('/admin');
    }
  }, [session, router]);

  // Fetch all tickets with user profiles joined
  const fetchTickets = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('tickets')
        .select(`
          id,
          product_category,
          issue_type,
          description,
          status,
          warranty_card_number,
          rating,
          feedback_comment,
          created_at,
          profiles (
            id,
            full_name,
            email,
            phone
          )
        `)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setTickets((data as unknown as Ticket[]) || []);
    } catch (err) {
      console.error('Error fetching tickets:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (session) {
      const load = async () => {
        await fetchTickets();
      };
      load();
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
    if (activeTicket) {
      const load = async () => {
        await fetchTicketEvents(activeTicket.id);
      };
      load();
    }
  }, [activeTicket, fetchTicketEvents]);

  // Scroll chat window to bottom
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [ticketEvents]);

  const handleLogout = () => {
    localStorage.removeItem('admin_session');
    router.push('/admin');
  };

  // Status transition handler
  const handleStatusChange = async (newStatus: 'New' | 'In Progress' | 'Pending Parts' | 'Resolved' | 'Closed') => {
    if (!activeTicket || !session) return;
    setUpdatingStatus(true);
    const oldStatus = activeTicket.status;

    try {
      const { error } = await supabase
        .from('tickets')
        .update({ status: newStatus })
        .eq('id', activeTicket.id);

      if (error) throw error;

      // Log status transition event
      await supabase.from('ticket_events').insert({
        ticket_id: activeTicket.id,
        actor_id: session.id,
        event_type: 'status_change',
        content: `Status updated from "${oldStatus}" to "${newStatus}" by SK Admin.`,
      });

      // Update local states
      setActiveTicket(prev => prev ? { ...prev, status: newStatus } : null);
      await fetchTickets();
      await fetchTicketEvents(activeTicket.id);
    } catch (err) {
      console.error('Error updating status:', err);
      alert('Failed to update ticket status.');
    } finally {
      setUpdatingStatus(false);
    }
  };

  // Send admin comment/chat message
  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newChatMsg.trim() || !activeTicket || !session) return;

    setSendingMsg(true);
    try {
      const { error } = await supabase
        .from('ticket_events')
        .insert({
          ticket_id: activeTicket.id,
          actor_id: session.id,
          event_type: 'comment',
          content: newChatMsg.trim(),
        });

      if (error) throw error;

      setNewChatMsg('');
      await fetchTicketEvents(activeTicket.id);
    } catch (err) {
      console.error('Error sending chat message:', err);
    } finally {
      setSendingMsg(false);
    }
  };

  // Filtered tickets selector
  const filteredTickets = tickets.filter(ticket => {
    const matchesStatus = statusFilter === 'All' || ticket.status === statusFilter;
    const searchLower = searchQuery.toLowerCase();
    const matchesSearch = 
      ticket.id.toLowerCase().includes(searchLower) ||
      ticket.product_category.toLowerCase().includes(searchLower) ||
      ticket.issue_type.toLowerCase().includes(searchLower) ||
      (ticket.profiles?.full_name || '').toLowerCase().includes(searchLower) ||
      (ticket.profiles?.email || '').toLowerCase().includes(searchLower);

    return matchesStatus && matchesSearch;
  });

  // Calculate metrics
  const totalCount = tickets.length;
  const openCount = tickets.filter(t => t.status !== 'Closed').length;
  const closedCount = tickets.filter(t => t.status === 'Closed').length;
  
  const ratedTickets = tickets.filter(t => t.rating !== null);
  const averageRating = ratedTickets.length > 0
    ? (ratedTickets.reduce((sum, t) => sum + (t.rating || 0), 0) / ratedTickets.length).toFixed(1)
    : 'N/A';

  if (!session) {
    return (
      <div className={styles.loadingScreen}>
        <div className={styles.spinner}></div>
        <p>Verifying credentials...</p>
      </div>
    );
  }

  return (
    <main className={styles.main}>
      {/* Header */}
      <header className={styles.header}>
        <div className={styles.container}>
          <div className={styles.headerContent}>
            <div className={styles.logoRow}>
              <Image 
                src="https://www.skfans.com.pk/wp-content/uploads/2023/05/Sk-Fans-logo.png" 
                alt="SK Fans Logo" 
                width={120} 
                height={50}
                style={{ objectFit: 'contain' }}
              />
              <span className={styles.badge}>Control Room</span>
            </div>
            <div className={styles.adminMeta}>
              <span>{session.fullName} (Admin)</span>
              <button onClick={handleLogout} className={styles.logoutBtn}>
                Logout
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Operations Area */}
      <section className={styles.content}>
        <div className={styles.container}>
          <h1 className={styles.pageTitle}>Administrative Dashboard</h1>
          <p className={styles.pageSubtitle}>Monitor technical support requests, change resolution status, and talk to customers.</p>

          {/* Metrics Grid */}
          <div className={styles.metricsGrid}>
            <div className={styles.metricCard}>
              <span className={styles.metricLabel}>Total Lodged Complaints</span>
              <span className={styles.metricValue}>{totalCount}</span>
            </div>
            <div className={styles.metricCard}>
              <span className={styles.metricLabel}>Active / Open Cases</span>
              <span className={styles.metricValue}>{openCount}</span>
            </div>
            <div className={styles.metricCard}>
              <span className={styles.metricLabel}>Resolved & Closed</span>
              <span className={styles.metricValue}>{closedCount}</span>
            </div>
            <div className={styles.metricCard}>
              <span className={styles.metricLabel}>Customer Satisfaction (CSAT)</span>
              <span className={styles.metricValue}>
                {averageRating} {averageRating !== 'N/A' && <span className={styles.stars}>★</span>}
              </span>
            </div>
          </div>

          {/* Filters Bar */}
          <div className={styles.filterBar}>
            <div className={styles.searchGroup}>
              <span className={styles.searchIcon}>🔍</span>
              <input
                type="text"
                placeholder="Search by ticket ID, customer name, email or product..."
                className={styles.searchInput}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            
            <div className={styles.filterGroup}>
              <label className={styles.filterLabel}>Status Filter:</label>
              <select
                className={styles.filterSelect}
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="All">All Tickets</option>
                <option value="New">New</option>
                <option value="In Progress">In Progress</option>
                <option value="Pending Parts">Pending Parts</option>
                <option value="Resolved">Resolved</option>
                <option value="Closed">Closed</option>
              </select>
            </div>
          </div>

          {/* Tickets Table / List */}
          {loading ? (
            <div className={styles.loadingContainer}>
              <div className={styles.spinner}></div>
              <p>Loading operation records...</p>
            </div>
          ) : filteredTickets.length === 0 ? (
            <div className={styles.emptyState}>
              <span className={styles.emptyIcon}>📂</span>
              <h3>No matching complaints found</h3>
              <p>Try refining your search terms or filter selection.</p>
            </div>
          ) : (
            <div className={styles.tableWrapper}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Ticket ID</th>
                    <th>Customer Name</th>
                    <th>Product</th>
                    <th>Issue Description</th>
                    <th>Status</th>
                    <th>Rating</th>
                    <th>Created At</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredTickets.map(ticket => (
                    <tr 
                      key={ticket.id} 
                      onClick={() => setActiveTicket(ticket)}
                      className={`${styles.tableRow} ${activeTicket?.id === ticket.id ? styles.activeRow : ''}`}
                    >
                      <td className={styles.boldCell}>#{ticket.id}</td>
                      <td>
                        <div className={styles.custCell}>
                          <span className={styles.custName}>{ticket.profiles?.full_name}</span>
                          <span className={styles.custEmail}>{ticket.profiles?.email}</span>
                        </div>
                      </td>
                      <td>
                        <div className={styles.prodCell}>
                          <span className={styles.categoryName}>{ticket.product_category}</span>
                          <span className={styles.issueName}>{ticket.issue_type}</span>
                        </div>
                      </td>
                      <td className={styles.descCell}>{ticket.description}</td>
                      <td>
                        <span className={`${styles.statusBadge} ${styles[ticket.status.replace(' ', '')]}`}>
                          {ticket.status}
                        </span>
                      </td>
                      <td>
                        {ticket.rating ? (
                          <span className={styles.stars}>
                            {'★'.repeat(ticket.rating)}{'☆'.repeat(5 - ticket.rating)}
                          </span>
                        ) : (
                          <span className={styles.unratedText}>Unrated</span>
                        )}
                      </td>
                      <td className={styles.dateCell}>
                        {new Date(ticket.created_at).toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* Right Side sliding Detail & Chat Drawer */}
      {activeTicket && (
        <>
          <div 
            className={styles.drawerBackdrop} 
            onClick={() => setActiveTicket(null)}
          />
          <div className={styles.drawer}>
            {/* Top 20% - Ticket Details Header */}
            <div className={styles.drawerHeader}>
              <button 
                onClick={() => setActiveTicket(null)} 
                className={styles.drawerClose}
              >
                ×
              </button>
              
              <div className={styles.drawerHeaderTop}>
                <div>
                  <span className={styles.drawerTicketId}>Ticket #{activeTicket.id}</span>
                  <h3 className={styles.drawerCustomerName}>{activeTicket.profiles?.full_name}</h3>
                  <span className={styles.drawerCustomerPhone}>{activeTicket.profiles?.phone || 'No phone registered'}</span>
                  <span className={styles.drawerCustomerEmail}>{activeTicket.profiles?.email}</span>
                </div>
                
                {/* Status Switcher Dropdown */}
                <div className={styles.statusDropdownContainer}>
                  <label className={styles.statusDropdownLabel}>Change Status:</label>
                  <select
                    className={styles.statusSelect}
                    value={activeTicket.status}
                    onChange={(e) => handleStatusChange(e.target.value as Ticket['status'])}
                    disabled={updatingStatus}
                  >
                    <option value="New">New</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Pending Parts">Pending Parts</option>
                    <option value="Resolved">Resolved</option>
                    <option value="Closed">Closed</option>
                  </select>
                </div>
              </div>

              <div className={styles.drawerHeaderMeta}>
                <div>
                  <span className={styles.drawerMetaLabel}>Category</span>
                  <span className={styles.drawerMetaVal}>{activeTicket.product_category}</span>
                </div>
                <div>
                  <span className={styles.drawerMetaLabel}>Issue Type</span>
                  <span className={styles.drawerMetaVal}>{activeTicket.issue_type}</span>
                </div>
                {activeTicket.warranty_card_number && (
                  <div>
                    <span className={styles.drawerMetaLabel}>Warranty Card</span>
                    <span className={styles.drawerMetaVal}>{activeTicket.warranty_card_number}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Below 80% - Chat & Messages Area */}
            <div className={styles.drawerBody}>
              <div className={styles.chatHistory}>
                {/* Description block in history */}
                <div className={styles.ticketIntroBlock}>
                  <strong>Complaint Description:</strong>
                  <p className={styles.introDescription}>{activeTicket.description}</p>
                </div>

                {/* Rating Display if available */}
                {activeTicket.rating && (
                  <div className={styles.drawerFeedbackBlock}>
                    <strong>Customer Satisfaction Rating:</strong>
                    <div className={styles.drawerStarsRow}>
                      <span className={styles.stars}>
                        {'★'.repeat(activeTicket.rating)}{'☆'.repeat(5 - activeTicket.rating)}
                      </span>
                      {activeTicket.feedback_comment && (
                        <p className={styles.drawerFeedbackComment}>&quot;{activeTicket.feedback_comment}&quot;</p>
                      )}
                    </div>
                  </div>
                )}

                <div className={styles.divider}>Conversation Logs</div>

                {loadingEvents ? (
                  <div className={styles.chatLoading}>
                    <div className={styles.spinner}></div>
                    <p>Loading logs...</p>
                  </div>
                ) : ticketEvents.length === 0 ? (
                  <div className={styles.chatEmpty}>
                    <p>No chat history available. Send a message to start conversation.</p>
                  </div>
                ) : (
                  ticketEvents.map((event) => {
                    if (event.event_type === 'comment') {
                      const isCustomer = event.actor_id !== session.id;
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
                  placeholder="Type message to client..."
                  className={styles.chatInput}
                  value={newChatMsg}
                  onChange={(e) => setNewChatMsg(e.target.value)}
                  disabled={sendingMsg}
                />
                <button 
                  type="submit" 
                  className={styles.chatSendBtn}
                  disabled={sendingMsg || !newChatMsg.trim()}
                >
                  {sendingMsg ? 'Sending...' : 'Reply'}
                </button>
              </form>
            </div>
          </div>
        </>
      )}
    </main>
  );
}
