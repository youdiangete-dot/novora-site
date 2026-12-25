'use client';
import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {useEffect,useState} from 'react';
import styles from './SiteHeader.module.css';
type State = {status:'loading'|'guest'|'unavailable'} | {status:'member';name:string};
export default function MemberNav({href,traditional}:{href:string;traditional:boolean}) {
  const pathname=usePathname();
  const [state,setState]=useState<State>({status:'loading'});
  useEffect(()=>{
    let controller:AbortController|null=null;
    let active=true;
    const refresh=()=>{
      controller?.abort();
      const request=new AbortController();
      controller=request;
      void fetch('/api/membership',{credentials:'same-origin',cache:'no-store',signal:request.signal})
        .then(async response=>{
          if(!response.ok) throw Error();
          const result=await response.json();
          if(!active||request.signal.aborted) return;
          if(result.authenticated===true && typeof result.email==='string') {
            const name=typeof result.profile?.name==='string'?result.profile.name.trim().slice(0,48):'';
            setState({status:'member',name});
          } else setState({status:'guest'});
        }).catch(()=>{if(active&&!request.signal.aborted)setState({status:'unavailable'});});
    };
    const changed=()=>{setState({status:'loading'});refresh();};
    refresh();
    window.addEventListener('novora:member-changed',changed);
    window.addEventListener('focus',refresh);
    return ()=>{active=false;controller?.abort();window.removeEventListener('novora:member-changed',changed);window.removeEventListener('focus',refresh);};
  },[pathname]);
  if(state.status==='member') return <Link href={href} className={styles.memberIdentity}>
    <span aria-hidden="true" className={styles.memberDot} />
    <span className={styles.memberName}>{state.name || (traditional?'我的帳戶':'My account')}</span>
    <span className={styles.memberBadge}>{traditional?'已登入':'Signed in'}</span>
  </Link>;
  if(state.status==='loading') return <span role="status" className={styles.memberBadge}>{traditional?'確認會員中…':'Checking account…'}</span>;
  return <Link href={href}>{state.status==='unavailable'?(traditional?'會員中心':'Account'):(traditional?'會員登入／註冊':'Member sign in / register')}</Link>;
}
