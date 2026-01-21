import React, { useState } from 'react';
import { MapPin, Phone, Mail, Building, MessageSquare, Send } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';

const Footer: React.FC = () => {
  const { user, profile } = useAuth();
  const [feedback, setFeedback] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);

  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!user || !feedback.trim()) return;

    setSubmitting(true);
    setMessage(null);

    try {
      const { error } = await supabase
        .from('customer_feedback')
        .insert({
          user_id: user.id,
          user_email: user.email || '',
          feedback_text: feedback.trim(),
          page: window.location.pathname,
          status: 'new'
        });

      if (error) throw error;

      setMessage({ type: 'success', text: 'Thank you for your feedback!' });
      setFeedback('');

      setTimeout(() => setMessage(null), 5000);
    } catch (err) {
      console.error('Error submitting feedback:', err);
      setMessage({ type: 'error', text: 'Failed to submit feedback. Please try again.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer className="text-white mt-16" style={{ backgroundColor: '#000000' }}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {/* Customer Feedback Section */}
        {user && (
          <div className="mb-12 bg-gray-900 rounded-lg p-6 border border-gray-700">
            <div className="flex items-center mb-4">
              <MessageSquare className="h-5 w-5 mr-2 text-blue-400" />
              <h4 className="text-lg font-semibold">Send Us Your Feedback</h4>
            </div>
            <form onSubmit={handleFeedbackSubmit} className="space-y-4">
              <textarea
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
                placeholder="Share your thoughts, suggestions, or report issues..."
                rows={3}
                className="w-full px-4 py-2 bg-gray-800 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                disabled={submitting}
              />
              <div className="flex items-center justify-between">
                {message && (
                  <p className={`text-sm ${message.type === 'success' ? 'text-green-400' : 'text-red-400'}`}>
                    {message.text}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={submitting || !feedback.trim()}
                  className="ml-auto flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-600 disabled:cursor-not-allowed transition-colors"
                >
                  <Send className="h-4 w-4" />
                  {submitting ? 'Sending...' : 'Send Feedback'}
                </button>
              </div>
            </form>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* Company Info */}
          <div>
            <div className="flex items-center mb-4">
              <img 
                src="https://megamerchbranding.co.uk/cdn/shop/files/Mega_Merch_Branding_Logo.png?v=1731922319&width=300" 
                alt="Mega Merch Branding Logo" 
                className="h-12 w-auto mr-3"
              />
              <div>
                <h3 className="text-lg font-bold">Mega Merch Branding</h3>
                <p className="text-gray-300 text-sm">DTF Transfer Specialists</p>
              </div>
            </div>
            <p className="text-gray-300 text-sm leading-relaxed">
              Professional DTF transfer printing services with high-quality materials 
              and fast delivery across the UK.
            </p>
          </div>

          {/* Contact Information */}
          <div>
            <h4 className="text-lg font-semibold mb-4 flex items-center">
              <Phone className="h-5 w-5 mr-2" />
              Contact Us
            </h4>
            <div className="space-y-3 text-sm text-gray-300">
              <div className="flex items-start space-x-2">
                <MapPin className="h-4 w-4 mt-0.5 flex-shrink-0" />
                <div>
                  <p>UNITS 9-10 SPACE BUSINESS CENTRE</p>
                  <p>OLYMPUS PARK, QUEDGELEY</p>
                  <p>GLOUCESTER, ENGLAND</p>
                  <p className="font-medium">GL2 4AL</p>
                </div>
              </div>
              
              <div className="flex items-center space-x-2">
                <Phone className="h-4 w-4" />
                <div>
                  <p>Mobile: <a href="tel:07592959718" className="hover:text-white transition-colors">07592 959718</a></p>
                  <p>Office: <a href="tel:01452238424" className="hover:text-white transition-colors">01452 238424</a></p>
                </div>
              </div>
              
              <div className="flex items-center space-x-2">
                <Mail className="h-4 w-4" />
                <a 
                  href="mailto:hello@megamerchbranding.co.uk" 
                  className="hover:text-white transition-colors"
                >
                  hello@megamerchbranding.co.uk
                </a>
              </div>
            </div>
          </div>

          {/* Company Details */}
          <div>
            <h4 className="text-lg font-semibold mb-4 flex items-center">
              <Building className="h-5 w-5 mr-2" />
              Company Details
            </h4>
            <div className="space-y-2 text-sm text-gray-300">
              <p>
                <span className="font-medium">Company:</span><br />
                Mega Merch Branding Ltd
              </p>
              <p>
                <span className="font-medium">VAT No:</span><br />
                481 799 338
              </p>
              <p>
                <span className="font-medium">Company Number:</span><br />
                06976971
              </p>
              <p className="text-xs text-gray-400 mt-4">
                Company registered in England and Wales
              </p>
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="border-t-2 border-gray-700 mt-8 pt-8">
          <div className="flex flex-col md:flex-row justify-between items-center">
            <p className="text-sm text-gray-400">
              © {new Date().getFullYear()} Mega Merch Branding Ltd. All rights reserved.
            </p>
            <div className="flex space-x-6 mt-4 md:mt-0">
              <a href="#" className="text-sm text-gray-400 hover:text-white transition-colors">
                Privacy Policy
              </a>
              <a href="#" className="text-sm text-gray-400 hover:text-white transition-colors">
                Terms of Service
              </a>
              <a href="#" className="text-sm text-gray-400 hover:text-white transition-colors">
                Returns Policy
              </a>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;