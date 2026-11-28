import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import Cookies from 'js-cookie';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  ShieldCheck,
  X,
} from 'lucide-react';
import PropTypes from 'prop-types';
import apiRequest from '../../utils/api';
import { resetUser } from '../../features/users/userSlice';

const REDIRECT_SECONDS = 5;

// Mirrors the server's rules (password.controller.js) and the Register page.
const RULES = [
  { id: 'length', label: 'At least 8 characters', test: (p) => p.length >= 8 },
  { id: 'upper', label: 'One uppercase letter', test: (p) => /[A-Z]/.test(p) },
  { id: 'lower', label: 'One lowercase letter', test: (p) => /[a-z]/.test(p) },
  { id: 'number', label: 'One number', test: (p) => /[0-9]/.test(p) },
  {
    id: 'symbol',
    label: 'One special character',
    // Same symbol set the server's validator.isStrongPassword accepts.
    test: (p) => /[-#!$@£%^&*()_+|~=`{}[\]:";'<>?,./\\ ]/.test(p),
  },
];

const STRENGTH = [
  { label: 'Too weak', bar: 'bg-red-500', text: 'text-red-600' },
  { label: 'Weak', bar: 'bg-red-500', text: 'text-red-600' },
  { label: 'Fair', bar: 'bg-amber-500', text: 'text-amber-600' },
  { label: 'Good', bar: 'bg-amber-500', text: 'text-amber-600' },
  { label: 'Strong', bar: 'bg-green-500', text: 'text-green-600' },
  { label: 'Very strong', bar: 'bg-green-600', text: 'text-green-700' },
];

const Spinner = ({ className = 'w-4 h-4 border-white' }) => (
  <div
    className={`border-2 ${className} border-t-transparent rounded-full animate-spin`}
  />
);

const PasswordInput = ({
  id,
  label,
  value,
  onChange,
  show,
  onToggle,
  hasError,
  inputRef,
  describedBy,
}) => (
  <div className="space-y-2">
    <label htmlFor={id} className="block text-sm font-medium text-gray-700">
      {label}
    </label>
    <div className="relative">
      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
      <input
        ref={inputRef}
        type={show ? 'text' : 'password'}
        id={id}
        name={id}
        autoComplete="new-password"
        value={value}
        onChange={onChange}
        aria-invalid={hasError}
        aria-describedby={describedBy}
        className={`w-full pl-10 pr-12 py-2 border ${
          hasError ? 'border-red-500' : 'border-gray-300'
        } rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-colors`}
      />
      <button
        type="button"
        onClick={onToggle}
        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
        aria-label={show ? 'Hide password' : 'Show password'}
      >
        {show ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
      </button>
    </div>
  </div>
);

Spinner.propTypes = { className: PropTypes.string };

PasswordInput.propTypes = {
  id: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  value: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
  show: PropTypes.bool.isRequired,
  onToggle: PropTypes.func.isRequired,
  hasError: PropTypes.bool,
  inputRef: PropTypes.oneOfType([PropTypes.func, PropTypes.object]),
  describedBy: PropTypes.string,
};

export const ResetPassword = () => {
  const { token } = useParams();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const passwordRef = useRef(null);

  // 'checking' | 'invalid' | 'ready' | 'done'
  const [status, setStatus] = useState('checking');
  const [maskedEmail, setMaskedEmail] = useState('');
  const [linkError, setLinkError] = useState('');

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [countdown, setCountdown] = useState(REDIRECT_SECONDS);

  // Check the link before showing the form.
  useEffect(() => {
    let cancelled = false;
    apiRequest
      .get(`/reset-password/${encodeURIComponent(token || '')}`)
      .then(({ data }) => {
        if (cancelled) return;
        setMaskedEmail(data.email || '');
        setStatus('ready');
      })
      .catch((err) => {
        if (cancelled) return;
        setLinkError(
          err.response?.data?.message ||
            "We couldn't verify this link. Check your connection and try again."
        );
        setStatus('invalid');
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  useEffect(() => {
    if (status === 'ready') passwordRef.current?.focus();
  }, [status]);

  // After success, count down then go to login.
  useEffect(() => {
    if (status !== 'done') return undefined;
    if (countdown <= 0) {
      navigate('/login', { replace: true, state: { passwordReset: true } });
      return undefined;
    }
    const id = setTimeout(() => setCountdown((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [status, countdown, navigate]);

  const results = useMemo(
    () => RULES.map((rule) => ({ ...rule, passed: rule.test(password) })),
    [password]
  );
  const score = results.filter((r) => r.passed).length;
  const allRulesPassed = score === RULES.length;
  const strength = STRENGTH[password ? score : 0];
  const mismatch = confirmPassword.length > 0 && confirmPassword !== password;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitted(true);
    setError('');

    if (!allRulesPassed) {
      setError('Your password doesn’t meet all the requirements yet.');
      passwordRef.current?.focus();
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      await apiRequest.post(`/reset-password/${encodeURIComponent(token)}`, {
        password,
        confirmPassword,
      });
      // The server signs out every session; clear this browser's too.
      localStorage.removeItem('authToken');
      Cookies.remove('authToken');
      dispatch(resetUser());
      setPassword('');
      setConfirmPassword('');
      setStatus('done');
    } catch (err) {
      const message =
        err.response?.data?.message ||
        "We couldn't reset your password. Check your connection and try again.";
      // The link died while the form was open (expired or already used).
      if (err.response?.status === 400 && /link/i.test(message)) {
        setLinkError(message);
        setStatus('invalid');
      } else {
        setError(message);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-gray-50 px-4 py-8">
      <div className="w-full max-w-md bg-white rounded-lg shadow-lg p-8">
        {status === 'checking' && (
          <div
            className="flex flex-col items-center justify-center py-12 space-y-4"
            aria-live="polite"
          >
            <Spinner className="border-blue-600 w-8 h-8" />
            <p className="text-gray-600">Checking your reset link...</p>
          </div>
        )}

        {status === 'invalid' && (
          <div className="text-center space-y-4">
            <div className="mx-auto w-12 h-12 rounded-full bg-amber-100 flex items-center justify-center">
              <AlertTriangle className="w-6 h-6 text-amber-600" />
            </div>
            <h1 className="text-2xl font-bold text-gray-900">
              Link expired or invalid
            </h1>
            <p className="text-gray-600">{linkError}</p>
            <p className="text-sm text-gray-500">
              Reset links expire after 30 minutes and can only be used once.
              If you requested more than one, only the newest link works.
            </p>
            <Link
              to="/forgot-password"
              className="block w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-lg transition-colors duration-200"
            >
              Request a new link
            </Link>
            <Link
              to="/login"
              className="inline-block text-sm text-blue-600 hover:text-blue-800 hover:underline"
            >
              Back to login
            </Link>
          </div>
        )}

        {status === 'ready' && (
          <>
            <div className="text-center space-y-4 mb-8">
              <div className="mx-auto w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center">
                <ShieldCheck className="w-6 h-6 text-blue-600" />
              </div>
              <h1 className="text-2xl font-bold text-gray-900">
                Set a new password
              </h1>
              <p className="text-gray-600">
                {maskedEmail ? (
                  <>
                    For the account{' '}
                    <span className="font-medium text-gray-900">
                      {maskedEmail}
                    </span>
                  </>
                ) : (
                  'Choose a strong password you haven’t used before.'
                )}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
              {error && (
                <div
                  role="alert"
                  className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-600 text-sm"
                >
                  {error}
                </div>
              )}

              <div className="space-y-3">
                <PasswordInput
                  id="password"
                  label="New Password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError('');
                  }}
                  show={showPassword}
                  onToggle={() => setShowPassword((s) => !s)}
                  hasError={submitted && !allRulesPassed}
                  inputRef={passwordRef}
                  describedBy="password-rules"
                />

                {/* Strength meter */}
                <div className="space-y-1">
                  <div className="flex gap-1" aria-hidden="true">
                    {RULES.map((rule, i) => (
                      <div
                        key={rule.id}
                        className={`h-1.5 flex-1 rounded-full transition-colors ${
                          password && i < score ? strength.bar : 'bg-gray-200'
                        }`}
                      />
                    ))}
                  </div>
                  {password && (
                    <p className={`text-xs font-medium ${strength.text}`}>
                      {strength.label}
                    </p>
                  )}
                </div>

                <ul id="password-rules" className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1">
                  {results.map((rule) => (
                    <li
                      key={rule.id}
                      className={`flex items-center gap-1.5 text-xs ${
                        rule.passed
                          ? 'text-green-700'
                          : submitted
                            ? 'text-red-600'
                            : 'text-gray-500'
                      }`}
                    >
                      {rule.passed ? (
                        <Check className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <X className="w-3.5 h-3.5 shrink-0" />
                      )}
                      {rule.label}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2">
                <PasswordInput
                  id="confirmPassword"
                  label="Confirm New Password"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (error) setError('');
                  }}
                  show={showConfirm}
                  onToggle={() => setShowConfirm((s) => !s)}
                  hasError={mismatch}
                  describedBy="confirm-hint"
                />
                <p id="confirm-hint" className="text-xs min-h-[1rem]">
                  {mismatch && (
                    <span className="text-red-600">Passwords do not match</span>
                  )}
                  {!mismatch && confirmPassword && (
                    <span className="text-green-700">Passwords match</span>
                  )}
                </p>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-lg transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <div className="flex items-center justify-center space-x-2">
                    <Spinner />
                    <span>Resetting password...</span>
                  </div>
                ) : (
                  'Reset password'
                )}
              </button>
            </form>

            <div className="text-center mt-6">
              <Link
                to="/login"
                className="text-sm text-blue-600 hover:text-blue-800 hover:underline"
              >
                Back to login
              </Link>
            </div>
          </>
        )}

        {status === 'done' && (
          <div className="text-center space-y-4" aria-live="polite">
            <div className="mx-auto w-12 h-12 rounded-full bg-green-100 flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6 text-green-600" />
            </div>
            <h1 className="text-2xl font-bold text-gray-900">
              Password reset
            </h1>
            <p className="text-gray-600">
              Your password has been changed and you&apos;ve been signed out on
              all devices. We&apos;ve also sent a confirmation to your email.
            </p>
            <button
              type="button"
              onClick={() =>
                navigate('/login', {
                  replace: true,
                  state: { passwordReset: true },
                })
              }
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-lg transition-colors duration-200"
            >
              Continue to login
            </button>
            <p className="text-sm text-gray-500">
              Redirecting in {countdown}s...
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default ResetPassword;
