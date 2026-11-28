import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, KeyRound, Mail, MailCheck, RotateCw } from 'lucide-react';
import apiRequest from '../../utils/api';

const RESEND_SECONDS = 60;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const Spinner = () => (
  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
);

export const ForgotPassword = () => {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [resendNotice, setResendNotice] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const id = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  const requestReset = async () => {
    setLoading(true);
    setError('');
    setResendNotice('');
    try {
      await apiRequest.post('/forgot-password', { email: email.trim() });
      if (sent) setResendNotice('A new link is on its way.');
      setSent(true);
      setCooldown(RESEND_SECONDS);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "We couldn't reach the server. Check your connection and try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) {
      setError('Email is required');
      return;
    }
    if (!EMAIL_PATTERN.test(trimmed)) {
      setError('Please enter a valid email');
      return;
    }
    requestReset();
  };

  const switchEmail = () => {
    setSent(false);
    setError('');
    setResendNotice('');
    setTimeout(() => inputRef.current?.focus(), 0);
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-gray-50 px-4 py-8">
      <div className="w-full max-w-md bg-white rounded-lg shadow-lg p-8">
        {!sent ? (
          <>
            <div className="text-center space-y-4 mb-8">
              <div className="mx-auto w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center">
                <KeyRound className="w-6 h-6 text-blue-600" />
              </div>
              <h1 className="text-2xl font-bold text-gray-900">
                Forgot your password?
              </h1>
              <p className="text-gray-600">
                Enter the email you signed up with and we&apos;ll send you a
                link to reset it.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6" noValidate>
              {error && (
                <div
                  role="alert"
                  className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-600 text-sm"
                >
                  {error}
                </div>
              )}

              <div className="space-y-2">
                <label
                  htmlFor="email"
                  className="block text-sm font-medium text-gray-700"
                >
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <input
                    ref={inputRef}
                    type="email"
                    id="email"
                    name="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (error) setError('');
                    }}
                    placeholder="Enter your email"
                    aria-invalid={Boolean(error)}
                    className={`w-full pl-10 pr-4 py-2 border ${
                      error ? 'border-red-500' : 'border-gray-300'
                    } rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-colors`}
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-lg transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <div className="flex items-center justify-center space-x-2">
                    <Spinner />
                    <span>Sending link...</span>
                  </div>
                ) : (
                  'Send reset link'
                )}
              </button>
            </form>
          </>
        ) : (
          <div className="text-center space-y-4" aria-live="polite">
            <div className="mx-auto w-12 h-12 rounded-full bg-green-100 flex items-center justify-center">
              <MailCheck className="w-6 h-6 text-green-600" />
            </div>
            <h1 className="text-2xl font-bold text-gray-900">
              Check your email
            </h1>
            <p className="text-gray-600">
              If an account exists for{' '}
              <span className="font-medium text-gray-900 break-all">
                {email.trim()}
              </span>
              , you&apos;ll get an email with a link to reset your password.
              The link expires in 30 minutes.
            </p>

            <div className="text-left text-sm text-gray-600 bg-gray-50 border border-gray-200 rounded-lg p-4 space-y-1">
              <p className="font-medium text-gray-700">Didn&apos;t get it?</p>
              <ul className="list-disc pl-5 space-y-1">
                <li>Check your spam or promotions folder.</li>
                <li>Make sure the email address above is correct.</li>
                <li>Wait a minute, then resend the link.</li>
              </ul>
            </div>

            {error && (
              <div
                role="alert"
                className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-600 text-sm"
              >
                {error}
              </div>
            )}
            {resendNotice && !error && (
              <p className="text-sm text-green-700">{resendNotice}</p>
            )}

            <button
              type="button"
              onClick={requestReset}
              disabled={loading || cooldown > 0}
              className="w-full flex items-center justify-center gap-2 border border-blue-600 text-blue-600 hover:bg-blue-50 font-medium py-2 px-4 rounded-lg transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? (
                <span>Sending...</span>
              ) : (
                <>
                  <RotateCw className="w-4 h-4" />
                  {cooldown > 0 ? `Resend link in ${cooldown}s` : 'Resend link'}
                </>
              )}
            </button>
            <button
              type="button"
              onClick={switchEmail}
              className="text-sm text-blue-600 hover:text-blue-800 hover:underline"
            >
              Use a different email
            </button>
          </div>
        )}

        <div className="text-center mt-6">
          <Link
            to="/login"
            className="inline-flex items-center gap-1 text-sm text-gray-600 hover:text-blue-700"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to login
          </Link>
        </div>
      </div>
    </div>
  );
};

export default ForgotPassword;
