import React, { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { Ticket } from '../types';
import { LifeBuoy, PlusCircle, MessageSquare, Send, CheckCircle2, Clock } from 'lucide-react';
import { cn } from '../lib/utils';
import { Pagination } from '../components/Pagination';

const PAGE_SIZE = 20;

export function SupportTickets() {
  const { user, profile } = useAuth();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [isMobileFormOpen, setIsMobileFormOpen] = useState(false);
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);

  const fetchTickets = async () => {
    if (!user) return;
    try {
      const { data: snap, error } = await supabase
        .from('tickets')
        .select('*')
        .eq('userId', user.id)
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error fetching tickets:', error);
      } else if (snap) {
        setTickets(snap as unknown as Ticket[]);
      }
    } catch (err) {
      console.error('Unexpected error fetching tickets:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTickets();
    if (!user) return;

    const channel = supabase
      .channel(`public:tickets:user_id=eq.${user.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'tickets', filter: `user_id=eq.${user.id}` },
        () => {
          fetchTickets();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !profile) return;
    if (!subject.trim() || !description.trim()) {
      toast.error('Please enter both a subject and detailed description.');
      return;
    }

    setSubmitting(true);
    const newTicket = {
      userId: user.id,
      userSerial: profile?.serialNumber || null,
      subject: subject.trim(),
      status: 'open',
      replies: [{ sender: 'user', text: description.trim(), createdAt: Date.now() }],
      createdAt: new Date().toISOString(),
    };

    const tempId = 'temp-' + Date.now();
    setTickets((prev) => [{ ...newTicket, id: tempId } as unknown as Ticket, ...prev]);

    try {
      const { error: insertErr } = await supabase.from('tickets').insert(newTicket);
      if (insertErr) throw insertErr;
      toast.success('Support ticket submitted! Our team will reply soon.');
      setIsMobileFormOpen(false);
      setSubject('');
      setDescription('');
      setCurrentPage(1);
      await fetchTickets();
    } catch (error: any) {
      console.error(error);
      toast.error(error?.message || 'Failed to submit ticket');
      await fetchTickets();
    } finally {
      setSubmitting(false);
    }
  };

  const openCount = tickets.filter((t) => t.status !== 'resolved').length;
  const resolvedCount = tickets.filter((t) => t.status === 'resolved').length;
  const totalPages = Math.max(1, Math.ceil(tickets.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedTickets = tickets.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <div className="w-full space-y-6 lg:space-y-8 pb-16">
      {/* Header Banner */}
      <div className="bg-gradient-to-br from-[#041645] via-[#07266E] to-[#0B3D9E] rounded-3xl lg:rounded-[2.4rem] p-6 sm:p-8 lg:px-10 lg:py-8 text-white border border-blue-400/20 shadow-xl shadow-blue-950/15 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-center gap-4 lg:gap-5">
          <div className="bg-white/10 border border-white/15 p-3.5 lg:p-4 rounded-2xl text-[#FB923C] shrink-0">
            <LifeBuoy className="w-7 h-7 lg:w-9 lg:h-9" />
          </div>
          <div>
            <h1 className="text-[2.2rem] sm:text-[2.8rem] lg:text-[3.2rem] font-extrabold font-display tracking-tight leading-tight">
              Support Tickets
            </h1>
            <p className="text-blue-100 font-medium text-[1.35rem] lg:text-[1.5rem] mt-0.5">
              Create a support request or follow up with admin replies in real time.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 self-start sm:self-auto shrink-0">
          <div className="hidden lg:flex items-center gap-3">
            <div className="px-4 py-2.5 rounded-2xl bg-white/10 border border-white/15 flex items-center gap-2 text-[1.35rem] font-bold">
              <Clock className="w-4 h-4 text-[#FB923C]" />
              <span className="tabular-nums">{openCount} Open</span>
            </div>
            <div className="px-4 py-2.5 rounded-2xl bg-white/10 border border-white/15 flex items-center gap-2 text-[1.35rem] font-bold">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span className="tabular-nums">{resolvedCount} Resolved</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsMobileFormOpen((prev) => !prev)}
            className="lg:hidden px-6 py-3.5 bg-[#F97316] hover:bg-[#EA580C] text-white rounded-2xl font-black text-[1.3rem] uppercase tracking-wider flex items-center justify-center gap-2 transition-all shadow-lg shadow-orange-500/25 cursor-pointer"
          >
            {isMobileFormOpen ? 'Cancel' : (
              <>
                <PlusCircle className="w-4 h-4" /> New Ticket
              </>
            )}
          </button>
        </div>
      </div>

      {/* Desktop 2-Column Workspace (Form always open on Desktop left column, collapsible on Mobile) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        <div
          className={cn(
            'lg:col-span-5 lg:sticky lg:top-24',
            isMobileFormOpen ? 'block' : 'hidden lg:block'
          )}
        >
          <form
            onSubmit={handleSubmit}
            className="bg-white dark:bg-[#0A1638] p-6 sm:p-8 rounded-3xl lg:rounded-[2.2rem] shadow-sm shadow-blue-950/[0.04] border border-[#D7E3F7] dark:border-[#1C3882]/55 space-y-5 transition-colors"
          >
            <div className="flex items-center gap-2.5 pb-2 border-b border-slate-100 dark:border-[#1C3882]/45">
              <PlusCircle className="w-5 h-5 text-[#F97316]" />
              <h2 className="text-[1.85rem] font-black font-display text-[#071845] dark:text-white">
                Open New Ticket
              </h2>
            </div>

            <div className="space-y-2">
              <label className="text-[1.25rem] font-black text-slate-600 dark:text-blue-200/80 ml-1 uppercase tracking-wider block">
                Subject Line
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Submission review question or deposit issue"
                className="w-full px-4 py-3.5 border border-[#CEDDF6] dark:border-[#1E3B8A]/65 bg-[#F4F7FE] dark:bg-[#050F2B] text-[#071845] dark:text-white rounded-2xl outline-none focus:ring-2 focus:ring-[#0B3D9E]/20 focus:border-[#0B3D9E] dark:focus:border-[#3B82F6] focus:bg-white dark:focus:bg-[#07153B] text-[1.45rem] placeholder:text-slate-400 dark:placeholder:text-blue-200/40 transition-all"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <label className="text-[1.25rem] font-black text-slate-600 dark:text-blue-200/80 ml-1 uppercase tracking-wider block">
                Detailed Description
              </label>
              <textarea
                required
                rows={5}
                placeholder="Provide clear details such as Job ID, Transaction ID, or screenshots info..."
                className="w-full px-4 py-3.5 border border-[#CEDDF6] dark:border-[#1E3B8A]/65 bg-[#F4F7FE] dark:bg-[#050F2B] text-[#071845] dark:text-white rounded-2xl outline-none focus:ring-2 focus:ring-[#0B3D9E]/20 focus:border-[#0B3D9E] dark:focus:border-[#3B82F6] focus:bg-white dark:focus:bg-[#07153B] resize-y text-[1.45rem] placeholder:text-slate-400 dark:placeholder:text-blue-200/40 transition-all"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-4 bg-[#F97316] hover:bg-[#EA580C] text-white rounded-2xl font-black text-[1.4rem] uppercase tracking-wider shadow-lg shadow-orange-500/25 disabled:opacity-50 transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              <Send className="w-4 h-4" />
              <span>{submitting ? 'Submitting...' : 'Submit Ticket'}</span>
            </button>
          </form>
        </div>

        {/* Right: Ticket Conversations List */}
        <div className="lg:col-span-7 space-y-5">
          {loading ? (
            <div className="bg-white dark:bg-[#0A1638] p-12 rounded-3xl border border-[#D7E3F7] dark:border-[#1C3882]/55 flex justify-center">
              <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-[#0B3D9E] dark:border-[#F97316]" />
            </div>
          ) : tickets.length === 0 ? (
            <div className="bg-white dark:bg-[#0A1638] p-12 rounded-3xl lg:rounded-[2.2rem] border border-dashed border-[#D7E3F7] dark:border-[#1C3882]/55 text-center space-y-3">
              <LifeBuoy className="w-12 h-12 text-[#0B3D9E]/40 dark:text-blue-400/50 mx-auto" />
              <p className="text-[1.7rem] font-bold text-[#071845] dark:text-white">No support tickets yet</p>
              <p className="text-[1.35rem] text-slate-500 dark:text-blue-200/70 font-medium">
                Use the ticket form to reach our support team anytime.
              </p>
            </div>
          ) : (
            paginatedTickets.map((ticket) => (
              <div
                key={ticket.id}
                className="bg-white dark:bg-[#0A1638] p-6 sm:p-7 rounded-3xl lg:rounded-[2.2rem] border border-[#D7E3F7] dark:border-[#1C3882]/55 shadow-sm shadow-blue-950/[0.04] space-y-4 transition-colors"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <h3 className="text-[1.85rem] font-bold text-[#071845] dark:text-white leading-tight">
                      {ticket.subject}
                    </h3>
                    <p className="text-[1.2rem] text-slate-500 dark:text-blue-200/70 font-bold uppercase tracking-wider tabular-nums">
                      Submitted: {ticket.createdAt ? new Date(ticket.createdAt as any).toLocaleString() : ''}
                    </p>
                  </div>
                  <div
                    className={cn(
                      'px-4 py-1.5 rounded-xl text-[1.2rem] font-black uppercase tracking-wider self-start shrink-0',
                      ticket.status === 'resolved'
                        ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400'
                        : 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400'
                    )}
                  >
                    {ticket.status === 'resolved' ? 'Resolved' : 'Open'}
                  </div>
                </div>

                <div className="bg-[#F2F6FE] dark:bg-[#050F2B] p-4 rounded-2xl text-[#071845] dark:text-blue-100 text-[1.4rem] leading-relaxed border border-[#DCE7FA] dark:border-[#1C3882]/60 whitespace-pre-wrap">
                  {Array.isArray(ticket.replies) && ticket.replies.length > 0 ? ticket.replies[0].text : 'No description'}
                </div>

                {Array.isArray(ticket.replies) && ticket.replies.length > 1 && (
                  <div className="mt-4 space-y-3">
                    {ticket.replies.slice(1).map((reply: any, i: number) => (
                      <div
                        key={i}
                        className={cn(
                          'p-4 rounded-2xl text-[1.4rem] font-medium leading-relaxed',
                          reply.sender === 'admin'
                            ? 'bg-[#EFF4FC] dark:bg-[#102255] border border-[#B6CCF4] dark:border-[#2C4DA3] text-[#071845] dark:text-blue-100 mr-4 sm:mr-10'
                            : 'bg-[#F2F6FE] dark:bg-[#050F2B] border border-[#DCE7FA] dark:border-[#1C3882]/60 text-[#071845] dark:text-blue-100 ml-4 sm:ml-10'
                        )}
                      >
                        <div className="flex items-center gap-2 font-black text-[1.15rem] uppercase tracking-wider mb-1 text-[#0B3D9E] dark:text-[#FB923C]">
                          {reply.sender === 'admin' ? (
                            <>
                              <MessageSquare className="w-3.5 h-3.5" /> Admin
                            </>
                          ) : (
                            'You'
                          )}
                        </div>
                        <p className="whitespace-pre-wrap">{reply.text}</p>
                      </div>
                    ))}
                  </div>
                )}

                {ticket.adminReply && (!Array.isArray(ticket.replies) || ticket.replies.length === 0) && (
                  <div className="bg-[#EFF4FC] dark:bg-[#102255] border border-[#B6CCF4] dark:border-[#2C4DA3] p-4 rounded-2xl mt-4 mr-4 sm:mr-10">
                    <div className="flex items-center gap-2 text-[#0B3D9E] dark:text-[#FB923C] font-black text-[1.15rem] uppercase tracking-wider mb-1.5">
                      <MessageSquare className="w-3.5 h-3.5" /> Admin Reply
                    </div>
                    <p className="text-[#071845] dark:text-blue-100 text-[1.4rem] font-medium">{ticket.adminReply}</p>
                  </div>
                )}

                {ticket.status !== 'resolved' && !String(ticket.id).startsWith('temp-') && (
                  <ReplyBox
                    ticketId={ticket.id}
                    onOptimisticReply={(reply) => {
                      setTickets((prev) =>
                        prev.map((t) => (t.id === ticket.id ? { ...t, replies: [...(t.replies || []), reply] } : t))
                      );
                    }}
                  />
                )}
              </div>
            ))
          )}

          {tickets.length > 0 && (
            <Pagination
              currentPage={safePage}
              totalItems={tickets.length}
              pageSize={PAGE_SIZE}
              onPageChange={setCurrentPage}
              itemLabel="tickets"
            />
          )}
        </div>
      </div>
    </div>
  );
}

const ReplyBox = ({ ticketId, onOptimisticReply }: { ticketId: string; onOptimisticReply: (reply: any) => void }) => {
  const [replyMessage, setReplyMessage] = useState('');
  const [sending, setSending] = useState(false);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyMessage.trim()) return;
    setSending(true);

    const reply: { sender: 'user' | 'admin'; text: string; createdAt: number } = {
      sender: 'user',
      text: replyMessage.trim(),
      createdAt: Date.now(),
    };

    onOptimisticReply(reply);
    setReplyMessage('');

    try {
      const snap = await supabase.from('tickets').select('*').eq('id', ticketId).single();
      if (snap.error) throw snap.error;
      if (snap.data) {
        const ticket = snap.data as unknown as Ticket;
        let parsedReplies = ticket.replies;
        if (typeof parsedReplies === 'string') {
          try {
            parsedReplies = JSON.parse(parsedReplies);
          } catch {
            parsedReplies = [];
          }
        }
        const newReplies = Array.isArray(parsedReplies) ? [...parsedReplies] : [];
        newReplies.push(reply);
        const { error: updateErr } = await supabase.from('tickets').update({ replies: newReplies }).eq('id', ticketId);
        if (updateErr) throw updateErr;
      }
    } catch (err: any) {
      console.error(err);
      toast.error(err?.message || 'Failed to send reply');
    } finally {
      setSending(false);
    }
  };

  return (
    <form onSubmit={handleSend} className="mt-4 flex gap-3">
      <input
        type="text"
        value={replyMessage}
        onChange={(e) => setReplyMessage(e.target.value)}
        placeholder="Write a reply..."
        className="flex-1 px-4 py-3.5 border border-[#CEDDF6] dark:border-[#1E3B8A]/65 bg-[#F4F7FE] dark:bg-[#050F2B] text-[#071845] dark:text-white rounded-xl outline-none focus:ring-2 focus:ring-[#0B3D9E]/20 focus:border-[#0B3D9E] dark:focus:border-[#3B82F6] focus:bg-white dark:focus:bg-[#07153B] text-[1.4rem] placeholder:text-slate-400 dark:placeholder:text-blue-200/40 transition-all"
      />
      <button
        type="submit"
        disabled={sending || !replyMessage.trim()}
        className="px-6 py-3.5 bg-[#07266E] hover:bg-[#0B3D9E] text-white rounded-xl disabled:opacity-50 transition-all flex items-center justify-center gap-2 font-bold text-[1.35rem] shadow-md cursor-pointer shrink-0"
      >
        <Send className="w-4 h-4" />
        <span className="hidden sm:inline">Reply</span>
      </button>
    </form>
  );
};
