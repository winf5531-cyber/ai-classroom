// SPDX-License-Identifier: AGPL-3.0-only
// Shared by the Lit homepage and static lesson pages.
(() => {
  const base = new URL('.', document.currentScript.src);
  class ClassroomFeedback extends HTMLElement {
    constructor() {
      super();
      const root = this.attachShadow({mode:'open'});
      root.innerHTML = `
        <link rel="stylesheet">
        <div class="contact">
          <button id="open" type="button" aria-haspopup="dialog">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-8l-5 3v-3H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z"/><path d="M7.5 9h9m-9 4h5"/></svg>
            건의/신고
          </button>
          <span><strong>24시간 이내</strong>에 답변(또는 오류 수정) 드립니다.</span>
        </div>
        <dialog aria-labelledby="heading">
          <header><h2 id="heading">건의/신고</h2>
            <button type="button" aria-label="닫기" id="close">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>
            </button>
          </header>
        </dialog>`;
      root.querySelector('link').href = new URL('entry.css?v=1',base);
      this.dialog = root.querySelector('dialog');
      root.getElementById('open').addEventListener('click',()=>this.open());
      root.getElementById('close').addEventListener('click',()=>this.dialog.close());
    }

    open() {
      const dialog = this.dialog;
      if (dialog.open) return;
      // Isolate the form from lesson data and the webcam, even on the same site.
      const frame = document.createElement('iframe');
      frame.title = '건의/신고 작성';
      frame.sandbox = 'allow-forms allow-scripts';
      frame.allow = "camera 'none'; microphone 'none'; geolocation 'none'";
      frame.referrerPolicy = 'no-referrer';
      frame.height = '464';
      frame.src = new URL('form.html' + (this.hasAttribute('violet') ? '#violet' : ''),base);
      const onMessage = event => {
        if (event.source !== frame.contentWindow || event.origin !== 'null') return;
        const data = event.data;
        if (data?.type === 'feedback:close') dialog.close();
        if (data?.type === 'feedback:height' && Number.isFinite(data.height)) {
          frame.height = String(Math.min(1200, Math.max(140, Math.ceil(data.height))));
        }
      };
      window.addEventListener('message', onMessage);
      dialog.addEventListener('close',()=>{
        window.removeEventListener('message', onMessage);
        frame.remove();
      },{once:true});
      dialog.append(frame);
      dialog.showModal();
    }

    disconnectedCallback() {
      if (this.dialog.open) this.dialog.close();
    }
  }
  customElements.define('classroom-feedback', ClassroomFeedback);
})();
