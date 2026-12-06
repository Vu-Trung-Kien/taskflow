import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ApiError, authApi } from '../api';
import { useAuth } from '../auth';
import {
  AlertCircleIcon,
  EyeIcon,
  EyeOffIcon,
} from '../components/icons';
import { Brand } from '../components/layout/Brand';
import { Button } from '../components/ui/Button';

function messageOf(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  return error instanceof Error ? error.message : 'Đã xảy ra lỗi không xác định.';
}

export function AuthPage({ register = false }: { register?: boolean }) {
  const { signIn, sessionError } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    const form = new FormData(event.currentTarget);
    try {
      const result = register
        ? await authApi.register(
            String(form.get('name') ?? ''),
            String(form.get('email') ?? ''),
            String(form.get('password') ?? ''),
          )
        : await authApi.login(
            String(form.get('email') ?? ''),
            String(form.get('password') ?? ''),
          );
      signIn(result.user, result.accessToken);
      navigate('/projects', { replace: true });
    } catch (requestError) {
      setError(messageOf(requestError));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="tf-auth-layout">
      <section className="tf-auth-main" aria-labelledby="auth-title">
        <Brand className="tf-auth-brand" />
        <div className="tf-auth-card">
          <h1 id="auth-title" className="tf-auth-title">{register ? 'Đăng ký' : 'Đăng nhập'}</h1>

          {sessionError && (
            <div className="tf-auth-alert" role="alert">
              <AlertCircleIcon size={18} />
              <span>Không thể khôi phục phiên trước đó: {sessionError}</span>
            </div>
          )}

          {error && (
            <div className="tf-auth-alert" role="alert">
              <AlertCircleIcon size={18} />
              <span>{error}</span>
            </div>
          )}

          <form className="tf-auth-form" onSubmit={handleSubmit}>
            {register && (
              <div className="tf-field-group">
                <label htmlFor="name" className="tf-field-label">
                  Tên hiển thị
                </label>
                <input
                  id="name"
                  name="name"
                  className="tf-input"
                  autoComplete="name"
                  minLength={1}
                  maxLength={100}
                  required
                  placeholder="Ví dụ: Nguyễn Văn A"
                />
              </div>
            )}

            <div className="tf-field-group">
              <label htmlFor="email" className="tf-field-label">
                Email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                className="tf-input"
                autoComplete="email"
                required
                placeholder="ban@congty.com"
              />
            </div>

            <div className="tf-field-group">
              <div className="tf-label-row">
                <label htmlFor="password" className="tf-field-label">
                  Mật khẩu
                </label>
              </div>
              <div className="tf-password-input-wrapper">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  className="tf-input tf-password-input"
                  autoComplete={register ? 'new-password' : 'current-password'}
                  minLength={register ? 12 : 1}
                  maxLength={128}
                  required
                  placeholder={register ? 'Tối thiểu 12 ký tự' : 'Nhập mật khẩu của bạn'}
                />
                <button
                  type="button"
                  className="tf-password-toggle-btn"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                >
                  {showPassword ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
                </button>
              </div>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={submitting}
              className="tf-auth-submit-btn"
            >
              {register ? 'Tạo tài khoản' : 'Đăng nhập'}
            </Button>
          </form>

          <div className="tf-auth-footer">
            <span className="tf-auth-switch-text">
              {register ? 'Đã có tài khoản?' : 'Chưa có tài khoản?'}
            </span>{' '}
            <Link
              to={register ? '/login' : '/register'}
              className="tf-auth-switch-link"
            >
              {register ? 'Đăng nhập' : 'Đăng ký'}
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
