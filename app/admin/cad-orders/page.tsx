import Link from 'next/link';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import {
  ADMIN_ACCESS_COOKIE_MAX_AGE_SECONDS,
  ADMIN_ACCESS_COOKIE_NAME,
  ADMIN_ACCESS_COOKIE_PATH,
  createAdminAccessCookieValue,
  isAdminAccessConfigured,
  isValidAdminAccessCookie,
} from '../../../lib/server/admin-access';
import { listAllCadOrdersAdmin } from '../../../lib/studio/cad-orders';
import AdminCadOrdersClient from './AdminCadOrdersClient';
import styles from './admin-cad-orders.module.css';

export const dynamic = 'force-dynamic';

type Props = {
  searchParams?: Promise<{ access?: string }>;
};

async function submitAdminKey(formData: FormData) {
  'use server';
  const submitted = String(formData.get('adminAccessKey') || '');
  const cookieValue = createAdminAccessCookieValue(submitted);
  if (!cookieValue) {
    redirect('/admin/cad-orders?access=denied');
  }
  const cookieStore = await cookies();
  cookieStore.set(ADMIN_ACCESS_COOKIE_NAME, cookieValue, {
    httpOnly: true,
    maxAge: ADMIN_ACCESS_COOKIE_MAX_AGE_SECONDS,
    path: ADMIN_ACCESS_COOKIE_PATH,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
  });
  redirect('/admin/cad-orders');
}

export default async function AdminCadOrdersPage({ searchParams }: Props) {
  if (!isAdminAccessConfigured()) {
    return (
      <main className={styles.page}>
        <div className={styles.shell}>
          <section className={styles.notice}>
            <h1 className={styles.title}>尚未設定後台金鑰</h1>
            <p>請先於正式環境設定 <code>NOVORA_ADMIN_ACCESS_KEY</code>。</p>
          </section>
        </div>
      </main>
    );
  }

  const cookieStore = await cookies();
  const authed = isValidAdminAccessCookie(cookieStore.get(ADMIN_ACCESS_COOKIE_NAME)?.value);
  const sp = await searchParams;

  if (!authed) {
    return (
      <main className={styles.page}>
        <div className={styles.shell}>
          <section className={styles.hero}>
            <div>
              <p className={styles.eyebrow}>NOVORA Studio Operations</p>
              <h1 className={styles.title}>CAD 工單審核與付款解鎖台</h1>
            </div>
          </section>
          <section className={styles.notice}>
            <p>請輸入後台管理金鑰（與 <code>/admin/briefs</code> 共用 <code>NOVORA_ADMIN_ACCESS_KEY</code>）：</p>
            {sp?.access === 'denied' ? <p className={styles.feedbackErr}>金鑰不正確，請重試。</p> : null}
            <form action={submitAdminKey} className={styles.accessForm}>
              <label className={styles.fieldLabel}>
                Admin access key
                <input className={styles.input} type="password" name="adminAccessKey" required autoComplete="current-password" />
              </label>
              <button className={styles.btnPrimary} type="submit">進入後台</button>
            </form>
          </section>
        </div>
      </main>
    );
  }

  const { orders, schemaPending } = await listAllCadOrdersAdmin();

  return (
    <main className={styles.page}>
      <div className={styles.shell}>
        <header className={styles.hero}>
          <div>
            <p className={styles.eyebrow}>NOVORA Studio Operations</p>
            <h1 className={styles.title}>CAD 工單審核與付款解鎖台</h1>
          </div>
          <nav className={styles.navLinks}>
            <Link href="/admin/briefs" className={styles.navLink}>舊版需求審核</Link>
            <Link href="/zh-TW/studio" className={styles.navLink}>返回工作室</Link>
          </nav>
        </header>
        <AdminCadOrdersClient initialOrders={orders} schemaPending={schemaPending} />
      </div>
    </main>
  );
}
