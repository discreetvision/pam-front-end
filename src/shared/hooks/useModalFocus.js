import {useEffect,useRef} from 'react';
export default function useModalFocus(open,onClose,busy=false){
 const latest=useRef({onClose,busy});latest.current={onClose,busy};
 useEffect(()=>{
  if(!open)return;
  const previous=document.activeElement;
  const dialog=[...document.querySelectorAll('[role="dialog"]')].at(-1);
  if(!dialog)return;
  const candidates=()=>[...dialog.querySelectorAll('button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex="0"]')].filter(el=>el.getClientRects().length);
  (dialog.querySelector('input,select,textarea')||candidates()[0])?.focus();
  function key(event){
   if(event.key==='Escape'&&!latest.current.busy){event.preventDefault();latest.current.onClose();}
   if(event.key==='Tab'){
    const items=candidates(),first=items[0],last=items.at(-1);
    if(!first){event.preventDefault();return;}
    if(event.shiftKey&&(document.activeElement===first||!dialog.contains(document.activeElement))){event.preventDefault();last.focus();}
    else if(!event.shiftKey&&(document.activeElement===last||!dialog.contains(document.activeElement))){event.preventDefault();first.focus();}
   }
  }
  document.addEventListener('keydown',key);
  return()=>{document.removeEventListener('keydown',key);previous?.focus?.();};
 },[open]);
}
