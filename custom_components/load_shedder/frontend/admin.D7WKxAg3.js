var e=globalThis,t=e.ShadowRoot&&(e.ShadyCSS===void 0||e.ShadyCSS.nativeShadow)&&`adoptedStyleSheets`in Document.prototype&&`replace`in CSSStyleSheet.prototype,n=Symbol(),r=new WeakMap,i=class{constructor(e,t,r){if(this._$cssResult$=!0,r!==n)throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");this.cssText=e,this.t=t}get styleSheet(){let e=this.o,n=this.t;if(t&&e===void 0){let t=n!==void 0&&n.length===1;t&&(e=r.get(n)),e===void 0&&((this.o=e=new CSSStyleSheet).replaceSync(this.cssText),t&&r.set(n,e))}return e}toString(){return this.cssText}},a=e=>new i(typeof e==`string`?e:e+``,void 0,n),o=(e,...t)=>new i(e.length===1?e[0]:t.reduce((t,n,r)=>t+(e=>{if(!0===e._$cssResult$)return e.cssText;if(typeof e==`number`)return e;throw Error(`Value passed to 'css' function must be a 'css' function result: `+e+`. Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.`)})(n)+e[r+1],e[0]),e,n),s=(n,r)=>{if(t)n.adoptedStyleSheets=r.map(e=>e instanceof CSSStyleSheet?e:e.styleSheet);else for(let t of r){let r=document.createElement(`style`),i=e.litNonce;i!==void 0&&r.setAttribute(`nonce`,i),r.textContent=t.cssText,n.appendChild(r)}},c=t?e=>e:e=>e instanceof CSSStyleSheet?(e=>{let t=``;for(let n of e.cssRules)t+=n.cssText;return a(t)})(e):e,{is:l,defineProperty:u,getOwnPropertyDescriptor:d,getOwnPropertyNames:f,getOwnPropertySymbols:p,getPrototypeOf:m}=Object,ee=globalThis,te=ee.trustedTypes,ne=te?te.emptyScript:``,re=ee.reactiveElementPolyfillSupport,ie=(e,t)=>e,ae={toAttribute(e,t){switch(t){case Boolean:e=e?ne:null;break;case Object:case Array:e=e==null?e:JSON.stringify(e)}return e},fromAttribute(e,t){let n=e;switch(t){case Boolean:n=e!==null;break;case Number:n=e===null?null:Number(e);break;case Object:case Array:try{n=JSON.parse(e)}catch{n=null}}return n}},oe=(e,t)=>!l(e,t),se={attribute:!0,type:String,converter:ae,reflect:!1,useDefault:!1,hasChanged:oe};Symbol.metadata??=Symbol(`metadata`),ee.litPropertyMetadata??=new WeakMap;var ce=class extends HTMLElement{static addInitializer(e){this._$Ei(),(this.l??=[]).push(e)}static get observedAttributes(){return this.finalize(),this._$Eh&&[...this._$Eh.keys()]}static createProperty(e,t=se){if(t.state&&(t.attribute=!1),this._$Ei(),this.prototype.hasOwnProperty(e)&&((t=Object.create(t)).wrapped=!0),this.elementProperties.set(e,t),!t.noAccessor){let n=Symbol(),r=this.getPropertyDescriptor(e,n,t);r!==void 0&&u(this.prototype,e,r)}}static getPropertyDescriptor(e,t,n){let{get:r,set:i}=d(this.prototype,e)??{get(){return this[t]},set(e){this[t]=e}};return{get:r,set(t){let a=r?.call(this);i?.call(this,t),this.requestUpdate(e,a,n)},configurable:!0,enumerable:!0}}static getPropertyOptions(e){return this.elementProperties.get(e)??se}static _$Ei(){if(this.hasOwnProperty(ie(`elementProperties`)))return;let e=m(this);e.finalize(),e.l!==void 0&&(this.l=[...e.l]),this.elementProperties=new Map(e.elementProperties)}static finalize(){if(this.hasOwnProperty(ie(`finalized`)))return;if(this.finalized=!0,this._$Ei(),this.hasOwnProperty(ie(`properties`))){let e=this.properties,t=[...f(e),...p(e)];for(let n of t)this.createProperty(n,e[n])}let e=this[Symbol.metadata];if(e!==null){let t=litPropertyMetadata.get(e);if(t!==void 0)for(let[e,n]of t)this.elementProperties.set(e,n)}this._$Eh=new Map;for(let[e,t]of this.elementProperties){let n=this._$Eu(e,t);n!==void 0&&this._$Eh.set(n,e)}this.elementStyles=this.finalizeStyles(this.styles)}static finalizeStyles(e){let t=[];if(Array.isArray(e)){let n=new Set(e.flat(1/0).reverse());for(let e of n)t.unshift(c(e))}else e!==void 0&&t.push(c(e));return t}static _$Eu(e,t){let n=t.attribute;return!1===n?void 0:typeof n==`string`?n:typeof e==`string`?e.toLowerCase():void 0}constructor(){super(),this._$Ep=void 0,this.isUpdatePending=!1,this.hasUpdated=!1,this._$Em=null,this._$Ev()}_$Ev(){this._$ES=new Promise(e=>this.enableUpdating=e),this._$AL=new Map,this._$E_(),this.requestUpdate(),this.constructor.l?.forEach(e=>e(this))}addController(e){(this._$EO??=new Set).add(e),this.renderRoot!==void 0&&this.isConnected&&e.hostConnected?.()}removeController(e){this._$EO?.delete(e)}_$E_(){let e=new Map,t=this.constructor.elementProperties;for(let n of t.keys())this.hasOwnProperty(n)&&(e.set(n,this[n]),delete this[n]);e.size>0&&(this._$Ep=e)}createRenderRoot(){let e=this.shadowRoot??this.attachShadow(this.constructor.shadowRootOptions);return s(e,this.constructor.elementStyles),e}connectedCallback(){this.renderRoot??=this.createRenderRoot(),this.enableUpdating(!0),this._$EO?.forEach(e=>e.hostConnected?.())}enableUpdating(e){}disconnectedCallback(){this._$EO?.forEach(e=>e.hostDisconnected?.())}attributeChangedCallback(e,t,n){this._$AK(e,n)}_$ET(e,t){let n=this.constructor.elementProperties.get(e),r=this.constructor._$Eu(e,n);if(r!==void 0&&!0===n.reflect){let i=(n.converter?.toAttribute===void 0?ae:n.converter).toAttribute(t,n.type);this._$Em=e,i==null?this.removeAttribute(r):this.setAttribute(r,i),this._$Em=null}}_$AK(e,t){let n=this.constructor,r=n._$Eh.get(e);if(r!==void 0&&this._$Em!==r){let e=n.getPropertyOptions(r),i=typeof e.converter==`function`?{fromAttribute:e.converter}:e.converter?.fromAttribute===void 0?ae:e.converter;this._$Em=r;let a=i.fromAttribute(t,e.type);this[r]=a??this._$Ej?.get(r)??a,this._$Em=null}}requestUpdate(e,t,n,r=!1,i){if(e!==void 0){let a=this.constructor;if(!1===r&&(i=this[e]),n??=a.getPropertyOptions(e),!((n.hasChanged??oe)(i,t)||n.useDefault&&n.reflect&&i===this._$Ej?.get(e)&&!this.hasAttribute(a._$Eu(e,n))))return;this.C(e,t,n)}!1===this.isUpdatePending&&(this._$ES=this._$EP())}C(e,t,{useDefault:n,reflect:r,wrapped:i},a){n&&!(this._$Ej??=new Map).has(e)&&(this._$Ej.set(e,a??t??this[e]),!0!==i||a!==void 0)||(this._$AL.has(e)||(this.hasUpdated||n||(t=void 0),this._$AL.set(e,t)),!0===r&&this._$Em!==e&&(this._$Eq??=new Set).add(e))}async _$EP(){this.isUpdatePending=!0;try{await this._$ES}catch(e){Promise.reject(e)}let e=this.scheduleUpdate();return e!=null&&await e,!this.isUpdatePending}scheduleUpdate(){return this.performUpdate()}performUpdate(){if(!this.isUpdatePending)return;if(!this.hasUpdated){if(this.renderRoot??=this.createRenderRoot(),this._$Ep){for(let[e,t]of this._$Ep)this[e]=t;this._$Ep=void 0}let e=this.constructor.elementProperties;if(e.size>0)for(let[t,n]of e){let{wrapped:e}=n,r=this[t];!0!==e||this._$AL.has(t)||r===void 0||this.C(t,void 0,n,r)}}let e=!1,t=this._$AL;try{(e=this.shouldUpdate(t))?(this.willUpdate(t),this._$EO?.forEach(e=>e.hostUpdate?.()),this.update(t)):this._$EM()}catch(t){throw e=!1,this._$EM(),t}e&&this._$AE(t)}willUpdate(e){}_$AE(e){this._$EO?.forEach(e=>e.hostUpdated?.()),this.hasUpdated||(this.hasUpdated=!0,this.firstUpdated(e)),this.updated(e)}_$EM(){this._$AL=new Map,this.isUpdatePending=!1}get updateComplete(){return this.getUpdateComplete()}getUpdateComplete(){return this._$ES}shouldUpdate(e){return!0}update(e){this._$Eq&&=this._$Eq.forEach(e=>this._$ET(e,this[e])),this._$EM()}updated(e){}firstUpdated(e){}};ce.elementStyles=[],ce.shadowRootOptions={mode:`open`},ce[ie(`elementProperties`)]=new Map,ce[ie(`finalized`)]=new Map,re?.({ReactiveElement:ce}),(ee.reactiveElementVersions??=[]).push(`2.1.2`);var le=globalThis,ue=e=>e,de=le.trustedTypes,fe=de?de.createPolicy(`lit-html`,{createHTML:e=>e}):void 0,pe=`$lit$`,h=`lit$${Math.random().toFixed(9).slice(2)}$`,me=`?`+h,he=`<${me}>`,ge=document,_e=()=>ge.createComment(``),et=e=>e===null||typeof e!=`object`&&typeof e!=`function`,tt=Array.isArray,nt=e=>tt(e)||typeof e?.[Symbol.iterator]==`function`,rt=`[ 	
\f\r]`,it=/<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g,at=/-->/g,ot=/>/g,st=RegExp(`>|${rt}(?:([^\\s"'>=/]+)(${rt}*=${rt}*(?:[^ 	
\r"'\`<>=]|("|')|))|$)`,`g`),ct=/'/g,lt=/"/g,ut=/^(?:script|style|textarea|title)$/i,g=(e=>(t,...n)=>({_$litType$:e,strings:t,values:n}))(1),dt=Symbol.for(`lit-noChange`),_=Symbol.for(`lit-nothing`),ft=new WeakMap,pt=ge.createTreeWalker(ge,129);function mt(e,t){if(!tt(e)||!e.hasOwnProperty(`raw`))throw Error(`invalid template strings array`);return fe===void 0?t:fe.createHTML(t)}var ht=(e,t)=>{let n=e.length-1,r=[],i,a=t===2?`<svg>`:t===3?`<math>`:``,o=it;for(let t=0;t<n;t++){let n=e[t],s,c,l=-1,u=0;for(;u<n.length&&(o.lastIndex=u,(c=o.exec(n))!==null);)u=o.lastIndex,o===it?c[1]===`!--`?o=at:c[1]===void 0?c[2]===void 0?c[3]!==void 0&&(o=st):(ut.test(c[2])&&(i=RegExp(`</`+c[2],`g`)),o=st):o=ot:o===st?c[0]===`>`?(o=i??it,l=-1):c[1]===void 0?l=-2:(l=o.lastIndex-c[2].length,s=c[1],o=c[3]===void 0?st:c[3]===`"`?lt:ct):o===lt||o===ct?o=st:o===at||o===ot?o=it:(o=st,i=void 0);let d=o===st&&e[t+1].startsWith(`/>`)?` `:``;a+=o===it?n+he:l>=0?(r.push(s),n.slice(0,l)+pe+n.slice(l)+h+d):n+h+(l===-2?t:d)}return[mt(e,a+(e[n]||`<?>`)+(t===2?`</svg>`:t===3?`</math>`:``)),r]},gt=class e{constructor({strings:t,_$litType$:n},r){let i;this.parts=[];let a=0,o=0,s=t.length-1,c=this.parts,[l,u]=ht(t,n);if(this.el=e.createElement(l,r),pt.currentNode=this.el.content,n===2||n===3){let e=this.el.content.firstChild;e.replaceWith(...e.childNodes)}for(;(i=pt.nextNode())!==null&&c.length<s;){if(i.nodeType===1){if(i.hasAttributes())for(let e of i.getAttributeNames())if(e.endsWith(pe)){let t=u[o++],n=i.getAttribute(e).split(h),r=/([.?@])?(.*)/.exec(t);c.push({type:1,index:a,name:r[2],strings:n,ctor:r[1]===`.`?rn:r[1]===`?`?an:r[1]===`@`?on:nn}),i.removeAttribute(e)}else e.startsWith(h)&&(c.push({type:6,index:a}),i.removeAttribute(e));if(ut.test(i.tagName)){let e=i.textContent.split(h),t=e.length-1;if(t>0){i.textContent=de?de.emptyScript:``;for(let n=0;n<t;n++)i.append(e[n],_e()),pt.nextNode(),c.push({type:2,index:++a});i.append(e[t],_e())}}}else if(i.nodeType===8){if(i.data===me)c.push({type:2,index:a});else{let e=-1;for(;(e=i.data.indexOf(h,e+1))!==-1;)c.push({type:7,index:a}),e+=h.length-1}}a++}}static createElement(e,t){let n=ge.createElement(`template`);return n.innerHTML=e,n}};function _t(e,t,n=e,r){if(t===dt)return t;let i=r===void 0?n._$Cl:n._$Co?.[r],a=et(t)?void 0:t._$litDirective$;return i?.constructor!==a&&(i?._$AO?.(!1),a===void 0?i=void 0:(i=new a(e))._$AT(e,n,r),r===void 0?n._$Cl=i:(n._$Co??=[])[r]=i),i!==void 0&&(t=_t(e,i._$AS(e,t.values),i,r)),t}var en=class{constructor(e,t){this._$AV=[],this._$AN=void 0,this._$AD=e,this._$AM=t}get parentNode(){return this._$AM.parentNode}get _$AU(){return this._$AM._$AU}u(e){let{el:{content:t},parts:n}=this._$AD,r=(e?.creationScope??ge).importNode(t,!0);pt.currentNode=r;let i=pt.nextNode(),a=0,o=0,s=n[0];for(;s!==void 0;){if(a===s.index){let t;s.type===2?t=new tn(i,i.nextSibling,this,e):s.type===1?t=new s.ctor(i,s.name,s.strings,this,e):s.type===6&&(t=new sn(i,this,e)),this._$AV.push(t),s=n[++o]}a!==s?.index&&(i=pt.nextNode(),a++)}return pt.currentNode=ge,r}p(e){let t=0;for(let n of this._$AV)n!==void 0&&(n.strings===void 0?n._$AI(e[t]):(n._$AI(e,n,t),t+=n.strings.length-2)),t++}},tn=class e{get _$AU(){return this._$AM?._$AU??this._$Cv}constructor(e,t,n,r){this.type=2,this._$AH=_,this._$AN=void 0,this._$AA=e,this._$AB=t,this._$AM=n,this.options=r,this._$Cv=r?.isConnected??!0}get parentNode(){let e=this._$AA.parentNode,t=this._$AM;return t!==void 0&&e?.nodeType===11&&(e=t.parentNode),e}get startNode(){return this._$AA}get endNode(){return this._$AB}_$AI(e,t=this){e=_t(this,e,t),et(e)?e===_||e==null||e===``?(this._$AH!==_&&this._$AR(),this._$AH=_):e!==this._$AH&&e!==dt&&this._(e):e._$litType$===void 0?e.nodeType===void 0?nt(e)?this.k(e):this._(e):this.T(e):this.$(e)}O(e){return this._$AA.parentNode.insertBefore(e,this._$AB)}T(e){this._$AH!==e&&(this._$AR(),this._$AH=this.O(e))}_(e){this._$AH!==_&&et(this._$AH)?this._$AA.nextSibling.data=e:this.T(ge.createTextNode(e)),this._$AH=e}$(e){let{values:t,_$litType$:n}=e,r=typeof n==`number`?this._$AC(e):(n.el===void 0&&(n.el=gt.createElement(mt(n.h,n.h[0]),this.options)),n);if(this._$AH?._$AD===r)this._$AH.p(t);else{let e=new en(r,this),n=e.u(this.options);e.p(t),this.T(n),this._$AH=e}}_$AC(e){let t=ft.get(e.strings);return t===void 0&&ft.set(e.strings,t=new gt(e)),t}k(t){tt(this._$AH)||(this._$AH=[],this._$AR());let n=this._$AH,r,i=0;for(let a of t)i===n.length?n.push(r=new e(this.O(_e()),this.O(_e()),this,this.options)):r=n[i],r._$AI(a),i++;i<n.length&&(this._$AR(r&&r._$AB.nextSibling,i),n.length=i)}_$AR(e=this._$AA.nextSibling,t){for(this._$AP?.(!1,!0,t);e!==this._$AB;){let t=ue(e).nextSibling;ue(e).remove(),e=t}}setConnected(e){this._$AM===void 0&&(this._$Cv=e,this._$AP?.(e))}},nn=class{get tagName(){return this.element.tagName}get _$AU(){return this._$AM._$AU}constructor(e,t,n,r,i){this.type=1,this._$AH=_,this._$AN=void 0,this.element=e,this.name=t,this._$AM=r,this.options=i,n.length>2||n[0]!==``||n[1]!==``?(this._$AH=Array(n.length-1).fill(new String),this.strings=n):this._$AH=_}_$AI(e,t=this,n,r){let i=this.strings,a=!1;if(i===void 0)e=_t(this,e,t,0),(a=!et(e)||e!==this._$AH&&e!==dt)&&(this._$AH=e);else{let r=e,o,s;for(e=i[0],o=0;o<i.length-1;o++)(s=_t(this,r[n+o],t,o))===dt&&(s=this._$AH[o]),a||=!et(s)||s!==this._$AH[o],s===_?e=_:e!==_&&(e+=(s??``)+i[o+1]),this._$AH[o]=s}a&&!r&&this.j(e)}j(e){e===_?this.element.removeAttribute(this.name):this.element.setAttribute(this.name,e??``)}},rn=class extends nn{constructor(){super(...arguments),this.type=3}j(e){this.element[this.name]=e===_?void 0:e}},an=class extends nn{constructor(){super(...arguments),this.type=4}j(e){this.element.toggleAttribute(this.name,!!e&&e!==_)}},on=class extends nn{constructor(e,t,n,r,i){super(e,t,n,r,i),this.type=5}_$AI(e,t=this){if((e=_t(this,e,t,0)??_)===dt)return;let n=this._$AH,r=e===_&&n!==_||e.capture!==n.capture||e.once!==n.once||e.passive!==n.passive,i=e!==_&&(n===_||r);r&&this.element.removeEventListener(this.name,this,n),i&&this.element.addEventListener(this.name,this,e),this._$AH=e}handleEvent(e){typeof this._$AH==`function`?this._$AH.call(this.options?.host??this.element,e):this._$AH.handleEvent(e)}},sn=class{constructor(e,t,n){this.element=e,this.type=6,this._$AN=void 0,this._$AM=t,this.options=n}get _$AU(){return this._$AM._$AU}_$AI(e){_t(this,e)}},cn={M:pe,P:h,A:me,C:1,L:ht,R:en,D:nt,V:_t,I:tn,H:nn,N:an,U:on,B:rn,F:sn};(0,le.litHtmlPolyfillSupport)?.(gt,tn),(le.litHtmlVersions??=[]).push(`3.3.3`);var ln=(e,t,n)=>{let r=n?.renderBefore??t,i=r._$litPart$;if(i===void 0){let e=n?.renderBefore??null;r._$litPart$=i=new tn(t.insertBefore(_e(),e),e,void 0,n??{})}return i._$AI(e),i},un=globalThis,v=class extends ce{constructor(){super(...arguments),this.renderOptions={host:this},this._$Do=void 0}createRenderRoot(){let e=super.createRenderRoot();return this.renderOptions.renderBefore??=e.firstChild,e}update(e){let t=this.render();this.hasUpdated||(this.renderOptions.isConnected=this.isConnected),super.update(e),this._$Do=ln(t,this.renderRoot,this.renderOptions)}connectedCallback(){super.connectedCallback(),this._$Do?.setConnected(!0)}disconnectedCallback(){super.disconnectedCallback(),this._$Do?.setConnected(!1)}render(){return dt}};v._$litElement$=!0,v.finalized=!0,un.litElementHydrateSupport?.({LitElement:v}),(0,un.litElementPolyfillSupport)?.({LitElement:v}),(un.litElementVersions??=[]).push(`4.2.2`);var dn={ATTRIBUTE:1,CHILD:2,PROPERTY:3,BOOLEAN_ATTRIBUTE:4,EVENT:5,ELEMENT:6},fn=e=>(...t)=>({_$litDirective$:e,values:t}),pn=class{constructor(e){}get _$AU(){return this._$AM._$AU}_$AT(e,t,n){this._$Ct=e,this._$AM=t,this._$Ci=n}_$AS(e,t){return this.update(e,t)}update(e,t){return this.render(...t)}},{I:mn}=cn,hn=e=>e,gn=()=>document.createComment(``),_n=(e,t,n)=>{let r=e._$AA.parentNode,i=t===void 0?e._$AB:t._$AA;if(n===void 0)n=new mn(r.insertBefore(gn(),i),r.insertBefore(gn(),i),e,e.options);else{let t=n._$AB.nextSibling,a=n._$AM,o=a!==e;if(o){let t;n._$AQ?.(e),n._$AM=e,n._$AP!==void 0&&(t=e._$AU)!==a._$AU&&n._$AP(t)}if(t!==i||o){let e=n._$AA;for(;e!==t;){let t=hn(e).nextSibling;hn(r).insertBefore(e,i),e=t}}}return n},er=(e,t,n=e)=>(e._$AI(t,n),e),tr={},nr=(e,t=tr)=>e._$AH=t,rr=e=>e._$AH,ir=e=>{e._$AR(),e._$AA.remove()},ar=fn(class extends pn{constructor(){super(...arguments),this.key=_}render(e,t){return this.key=e,t}update(e,[t,n]){return t!==this.key&&(nr(e),this.key=t),n}});function y(e,t,n){e.dispatchEvent(new CustomEvent(t,{detail:n,bubbles:!0,composed:!0}))}function b(e,t){customElements.get(e)||customElements.define(e,t)}var or={"power-plug":`🔌`,"power-plug-off":`⊘`,"power-plug-off-outline":`⭘`,battery:`🔋`,"transmission-tower":`⌁`,flash:`⚡️`,"solar-power":`☀️`,"generator-stationary":`⚙️`,"clock-outline":`🕒`,lock:`🔒`,"help-circle":`❓`,"alert-circle-outline":`⚠️`,"information-outline":`ℹ️`,pause:`⏸️`,play:`▶️`,"check-circle":`✔️`,"close-circle":`✖️`,"format-list-numbered":`☰`,engine:`⚙️`,"battery-alert":`🪫`,history:`🕒`,"filter-off-outline":`⊘`,menu:`☰`,"dots-vertical":`⋮`,"arrow-left":`←`,"chevron-right":`›`},sr=`•`;function x(e){return customElements.get(`ha-icon`)===void 0?g`<span class="ls-icon" aria-hidden="true">${or[e.replace(/^mdi:/,``)]??sr}</span>`:g`<ha-icon class="ls-icon" icon=${e.trim()===``?`mdi:help-circle`:e} aria-hidden="true"></ha-icon>`}function cr(e){window.history.pushState(null,``,e),window.dispatchEvent(new CustomEvent(`location-changed`,{detail:{replace:!1}}))}var S=o`
  :host {
    --ls-text: var(--primary-text-color, #212121);
    --ls-text-secondary: var(--secondary-text-color, #727272);
    --ls-divider: var(--divider-color, #e0e0e0);
    --ls-accent: var(--primary-color, #03a9f4);
    --ls-accent-text: var(--text-primary-color, #ffffff);
    --ls-surface: var(--card-background-color, #ffffff);
    --ls-warning: var(--warning-color, #ffa600);
    --ls-error: var(--error-color, #db4437);
    --ls-info: var(--info-color, #2196f3);
    --ls-success: var(--success-color, #43a047);
    --ls-radius: var(--ha-card-border-radius, 12px);
    --ls-gap: 12px;
    --ls-space-1: var(--ha-space-1, 4px);
    --ls-space-2: var(--ha-space-2, 8px);
    --ls-space-3: var(--ha-space-3, 12px);
    --ls-space-4: var(--ha-space-4, 16px);
    --ls-space-5: var(--ha-space-5, 20px);
    --ls-space-6: var(--ha-space-6, 24px);
    --ls-space-7: var(--ha-space-7, 28px);
    --ls-space-8: var(--ha-space-8, 32px);
    --ls-font-title: 1.25rem;
    --ls-font-heading: 1.05rem;
    --ls-font-body: 1rem;
    --ls-font-small: 0.875rem;
    display: block;
    color: var(--ls-text);
  }

  .ls-container {
    container-type: inline-size;
    container-name: ls;
    padding-block: 16px;
    padding-inline: 16px;
  }
  .ls-plain-card {
    background: var(--ls-surface);
    border: 1px solid var(--ls-divider);
    border-radius: var(--ls-radius);
  }

  .ls-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--ls-gap);
  }
  @container ls (max-width: 419.98px) {
    .ls-grid {
      grid-template-columns: minmax(0, 1fr);
    }
  }

  .ls-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--ls-gap);
    min-inline-size: 0;
    min-block-size: 48px;
    padding-block: 4px;
  }
  .ls-row > *,
  .ls-text {
    min-inline-size: 0;
    overflow-wrap: anywhere;
  }
  .ls-grow {
    flex: 1 1 12ch;
  }
  .ls-secondary {
    color: var(--ls-text-secondary);
  }

  button,
  .ls-button {
    box-sizing: border-box;
    min-block-size: 48px;
    min-inline-size: 48px;
    padding-inline: 16px;
    padding-block: 8px;
    font: inherit;
    color: var(--ls-text);
    background: transparent;
    border: 1px solid var(--divider-color, #e0e0e0);
    border-radius: var(--ls-radius);
    cursor: pointer;
    overflow-wrap: anywhere;
  }
  button:focus-visible,
  .ls-button:focus-visible {
    outline: 2px solid var(--ls-accent);
    outline-offset: 2px;
  }
  button.ls-primary {
    background: var(--ls-accent);
    color: var(--ls-accent-text);
    border-color: var(--ls-accent);
    font-weight: 600;
  }
  button[aria-disabled="true"] {
    background: transparent;
    color: var(--ls-text);
    border: 2px dashed var(--ls-accent);
    cursor: default;
  }
  button[aria-pressed="true"],
  .ls-button[aria-pressed="true"] {
    background: transparent;
    color: var(--ls-text);
    border-color: var(--ls-accent);
    box-shadow: inset 0 0 0 2px var(--ls-accent);
    font-weight: 600;
  }
  button:disabled,
  .ls-button:disabled {
    opacity: 0.5;
    cursor: default;
  }

  .ls-icon {
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    --mdc-icon-size: 24px;
  }

  .ls-state {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-inline-size: 0;
    overflow-wrap: anywhere;
    color: var(--ls-state-color, var(--ls-text));
    font-weight: 600;
  }
  ${a([[`on`,`var(--success-color, #43a047)`],[`shed`,`var(--warning-color, #ffa600)`],[`restoring`,`var(--info-color, #2196f3)`],[`override`,`var(--primary-color, #03a9f4)`],[`locked_out`,`var(--error-color, #db4437)`],[`unmanaged`,`var(--secondary-text-color, #727272)`],[`undetermined`,`var(--secondary-text-color, #727272)`],[`unavailable`,`var(--disabled-text-color, #bdbdbd)`]].map(([e,t])=>`.ls-state-${e} { --ls-state-color: ${t}; }`).join(`
`))}

  .ls-banner {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--ls-gap);
    min-inline-size: 0;
    padding-block: 8px;
    padding-inline: 12px;
    border: 1px solid var(--ls-warning);
    border-radius: var(--ls-radius);
    overflow-wrap: anywhere;
  }
  .ls-banner-error {
    border-color: var(--ls-error);
  }
`;b(`ls-button`,class extends v{static{this.properties={variant:{type:String},busy:{type:Boolean},disabled:{type:Boolean},label:{type:String},accessibleLabel:{type:String},icon:{type:String}}}static{this.styles=o`
    ${S}
    :host {
      display: inline-block;
    }
    button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: var(--ls-space-2);
      box-sizing: border-box;
      min-block-size: 48px;
      min-inline-size: 48px;
      padding-block: var(--ls-space-2);
      padding-inline: var(--ls-space-4);
      font: inherit;
      font-weight: 500;
      border-radius: 24px;
      border: 1px solid transparent;
      cursor: pointer;
      background: transparent;
      color: var(--ls-accent);
    }
    button.filled {
      background: var(--ls-accent);
      color: var(--ls-accent-text);
      border-color: var(--ls-accent);
    }
    button.outlined {
      border-color: var(--ls-accent);
    }
    button.danger {
      background: var(--ls-error);
      color: var(--ls-accent-text);
      border-color: var(--ls-error);
    }
    button.danger-outlined {
      border-color: var(--ls-error);
      color: var(--ls-error);
    }
    button:focus-visible {
      outline: 2px solid var(--ls-accent);
      outline-offset: 2px;
    }
    button:disabled {
      opacity: 0.5;
      cursor: default;
    }
    button[aria-busy="true"] {
      cursor: progress;
    }
    .spinner {
      inline-size: 1em;
      block-size: 1em;
      border: 2px solid currentcolor;
      border-block-start-color: transparent;
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
    }
    @keyframes spin {
      to {
        transform: rotate(360deg);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .spinner {
        animation: none;
      }
    }
  `}constructor(){super(),this._guard=e=>{(this.busy||this.disabled)&&(e.stopImmediatePropagation(),e.preventDefault())},this.variant=`outlined`,this.busy=!1,this.disabled=!1,this.label=``,this.accessibleLabel=``,this.addEventListener(`click`,this._guard,!0)}render(){let e=this.busy?g`<span class="spinner" aria-hidden="true"></span>`:this.icon===void 0||this.icon===``?_:x(this.icon);return g`<button
      type="button"
      class=${this.variant}
      ?disabled=${this.disabled}
      aria-label=${this.accessibleLabel===``?_:this.accessibleLabel}
      aria-busy=${this.busy?`true`:_}
    >
      ${e}<span>${this.label}</span>
    </button>`}focus(e){this.shadowRoot?.querySelector(`button`)?.focus(e)}});var lr={info:`mdi:information-outline`,warning:`mdi:alert-circle-outline`,error:`mdi:close-circle`,success:`mdi:check-circle`};b(`ls-alert`,class extends v{static{this.properties={tone:{type:String},text:{type:String},heading:{type:String},actionLabel:{type:String},actionBusy:{type:Boolean},quiet:{type:Boolean}}}static{this.styles=o`
    ${S}
    .alert {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px;
      min-inline-size: 0;
      padding-block: 10px;
      padding-inline: 12px;
      border-radius: 10px;
      background: color-mix(in srgb, var(--ls-alert-color) 14%, var(--ls-surface));
      overflow-wrap: anywhere;
    }
    .alert .ls-icon {
      color: var(--ls-alert-color);
    }
    .info {
      --ls-alert-color: var(--ls-info);
    }
    .warning {
      --ls-alert-color: var(--ls-warning);
    }
    .error {
      --ls-alert-color: var(--ls-error);
    }
    .success {
      --ls-alert-color: var(--ls-success);
    }
  `}constructor(){super(),this.tone=`info`,this.text=``}render(){if(this.text===``&&this.childElementCount===0)return _;let e=!this.quiet&&(this.tone===`error`||this.tone===`warning`)?`alert`:`status`,t=this.actionLabel??``;return g`<div class="alert ${this.tone}" role=${e}>
      ${x(lr[this.tone])}<span class="ls-grow"
        >${this.heading===void 0||this.heading===``?_:g`<b>${this.heading}</b> `}${this.text}<slot
        ></slot></span
      >${t===``?_:g`<ls-button
              variant="outlined"
              .label=${t}
              ?busy=${this.actionBusy===!0}
              @click=${()=>y(this,`ls-alert-action`,void 0)}
            ></ls-button>`}
    </div>`}}),b(`ls-banner`,class extends v{static{this.properties={kind:{type:String},text:{type:String},actionLabel:{type:String}}}static{this.styles=o`
    :host {
      display: block;
    }
  `}constructor(){super(),this.kind=`info`,this.text=``,this.actionLabel=``}render(){return this.text===``?_:g`<ls-alert
      .tone=${this.kind===`warning`?`warning`:`info`}
      .text=${this.text}
      .actionLabel=${this.actionLabel}
      @ls-alert-action=${e=>{e.stopPropagation(),y(this,`ls-banner-action`,void 0)}}
    ></ls-alert>`}});var ur={en:{"common.not_set_up":`Load Shedder is not set up`,"common.site_missing":`The selected site was not found`,"common.several_sites":`Several sites found. Showing the first; choose one in the card settings.`,"common.showing_site":`Showing {name}.`,"common.error":`The action failed: {message}`,"common.error_generic":`The action failed`,"duration.min":`{n} min`,"duration.hour":`{n} h`,"duration.hour_min":`{h} h {m} min`,"supply.title":`Supply`,"supply.runtime":`about {hours} left`,"supply.runtime_none":`less than a minute left`,"supply.monitor_only":`Monitor only: nothing is switched`,"shedding.title":`Load shedding`,"shedding.mode":`Load shedding mode`,"shedding.on":`On`,"shedding.off":`Off`,"shedding.off_for":`Off {duration}`,"shedding.tiers_off":`Tiers switched off: {n}`,"shedding.status_supply":`On {supply}`,"shedding.supply_unknown":`Supply unavailable`,"shedding.limit_pct":`{pct} % of the limit`,"shedding.limit_unknown":`Limit unknown`,"shedding.limit_missing_battery":`The battery's limit isn't known`,"shedding.meter_name":`Supply load`,"shedding.paused_until":`Paused until {time}`,"shedding.paused_open":`Paused until turned back on`,"shedding.paused":`Paused`,"shedding.pause_unavailable":`Pausing isn't available right now`,"tiers.title":`Tiers`,"tiers.level":`Tier {level}`,"tiers.state.on":`On`,"tiers.state.switched_off":`Switched off`,"tiers.state.overload_only":`Only on overload`,"tiers.state.unknown":`Unknown`,"tiers.back":`Back on in about {eta}`,"tiers.order":`· switched off from {level} up`,"tiers.turned_off_by":`Turned off by {name} at {time}`,"tiers.turned_off_at":`Turned off at {time}`,"tiers.devices":`Devices in {name}`,"tiers.switch":`Switch off on low battery: {name}`,"tiers.refuses":`Still switched off when needed: {names}`,"tiers.empty_heading":`Load Shedder isn't set up yet`,"tiers.empty_text":`Ask whoever manages Home Assistant to set it up.`,"tiers.empty_text_admin":`Add your power sources, tiers and loads in the admin panel.`,"tiers.open_admin":`Open the admin panel`,"state.on":`On`,"state.shed":`Shed`,"state.restoring":`Restoring`,"state.override":`Override`,"state.locked_out":`Locked out`,"state.unmanaged":`Unmanaged`,"state.undetermined":`Undetermined`,"state.unavailable":`Unavailable`,"load.turn_on_now":`Turn on now`,"load.turn_on_now_named":`Turn on now · {duration}, {name}`,"load.requested":`Requested…`,"load.state_kept_on":`Kept on`,"load.state_kept_off":`Kept off`,"load.cancel":`Cancel`,"load.cancel_named":`Cancel: {name} back to automatic`,"load.kept_on_until":`Kept on until {time}`,"load.override_unavailable":`Override unavailable`,"override.automatic":`Automatic`,"override.keep_on":`Keep on {duration}`,"override.keep_off":`Keep off`,"generator.start":`Start generator`,"generator.stop":`Stop generator`,"generator.state.idle":`Idle`,"generator.state.start_requested":`Start requested`,"generator.state.starting":`Starting`,"generator.state.running":`Running`,"generator.state.cooldown":`Cooling down`,"generator.state.failed":`Failed`,"generator.state.unavailable":`Unavailable`,"banner.connection_lost":`Connection lost`,"banner.reload_needed":`The integration was updated. Reload this page.`,"banner.reload":`Reload`,"panel.site":`Site`,"panel.admin":`Admin`,"panel.title_site":`Load Shedder · {site}`,"panel.menu":`Menu`,"panel.connecting":`Connecting to live updates…`,"card.site":`Site`,"card.title":`Title`,"card.show_generators":`Show generators`,"card.show_pause":`Show pause control`,"card.show_tiers":`Show tiers`,"admin.site":`Site`,"admin.sites_empty":`No sites are set up`,"admin.not_admin":`This panel is for administrators only`,"admin.title":`Load Shedder`,"admin.nav.overview":`Overview`,"admin.nav.activity":`Activity`,"admin.nav.back":`Back`,"admin.nav.set_up":`Set up`,"admin.section.sources.intro":`Where the house gets its power, and the inputs sources share.`,"admin.section.tiers.intro":`Groups of devices that are switched off together, in order.`,"admin.section.loads.intro":`The devices Load Shedder switches, by tier.`,"admin.section.options.intro":`Settings for the whole site.`,"admin.menu.more":`More actions`,"admin.menu.export":`Export settings`,"admin.menu.release_all":`Release all switched-off devices`,"admin.check.supply":`Supply`,"admin.check.tier":`Tier`,"admin.check.guard":`Overload guard`,"admin.check.restore":`Restore`,"admin.check.lockout":`Lockout`,"admin.check.override":`Override`,"admin.check.release":`Release`,"admin.check.monitor_only":`Monitor only`,"admin.result.ok":`OK`,"admin.result.blocks":`Blocks`,"admin.result.info":`Note`,"admin.why.title":`Why now`,"admin.why.eta":`Expected {time}`,"admin.source.title":`Sources`,"admin.source.starting":`Starting`,"admin.action.release_all":`Release all`,"admin.action.cancel_release":`Cancel release`,"admin.action.monitor_only_on":`Monitor only on`,"admin.action.monitor_only_off":`Monitor only off`,"admin.action.clear_lockout":`Clear lockout`,"admin.action.clear_failed_start":`Clear failed start`,"admin.action.confirm":`Confirm`,"admin.action.cancel":`Cancel`,"admin.confirm.release_all":`Release all shed loads? They are restored one after another, and the supply may become overloaded.`,"admin.confirm.monitor_only_on":`Turn monitor only on? Nothing is switched until you turn it off.`,"admin.confirm.monitor_only_off":`Turn monitor only off? Loads are switched again.`,"admin.banner.removed":`This site was removed. Choose another site.`,"admin.banner.site_not_loaded":`The requested site is not loaded. Showing the first site instead.`,"admin.banner.render_error":`This view could not be drawn. Use the load_shedder.* actions in Developer tools instead.`,"admin.empty.sources":`No sources`,"admin.empty.tiers":`No tiers`,"admin.empty.checks":`No checks`,"admin.trace.filter.all":`All`,"admin.trace.filter.applied":`Done`,"admin.trace.filter.would":`Would do`,"admin.trace.filter.refused":`Refused`,"admin.trace.filter.failed":`Failed`,"admin.export.title":`Export configuration`,"admin.export.failed":`The export failed: {message}`,"admin.supply.candidates":`Candidates: {names}`,"admin.supply.evidence":`Evidence: {text}`,"admin.source.watts":`{value} W`,"admin.source.amps":`{value} A`,"admin.source.over_target":`Over target`,"admin.source.over_cap":`Over the active limit`,"admin.tier.level":`Level {level}`,"admin.load.tier_missing":`Tier missing`,"admin.load.why_toggle":`Why now: {name}`,"admin.trace.filter_target":`Device or source`,"admin.trace.filter_outcome":`Outcome`,"admin.trace.target_removed":`Removed device or source`,"admin.trace.show_forget":`Show internal entries`,"admin.trace.action.shed":`{target} switched off`,"admin.trace.action.restore":`{target} turned back on`,"admin.trace.action.gen_start":`{target} started`,"admin.trace.action.gen_stop":`{target} stopped`,"admin.trace.action.forget":`{target}: state forgotten`,"admin.trace.action.tier_off":`{target}: load shedding turned off`,"admin.trace.action.tier_on":`{target}: load shedding turned back on`,"admin.trace.action.floor_reset":`{target}: battery floor reset`,"admin.section.activity.intro":`What Load Shedder did, and why. Newest first.`,"admin.trace.day.today":`Today`,"admin.trace.day.yesterday":`Yesterday`,"admin.trace.empty.nothing.title":`No activity yet`,"admin.trace.empty.nothing.text":`Decisions show here once Load Shedder acts or would act. Monitor only records what it would have done.`,"admin.trace.empty.none.title":`Nothing matches these filters`,"admin.trace.empty.none.text":`Change the filters to see more of what Load Shedder did.`,"admin.trace.show_all":`Show all`,"admin.confirm.title":`Please confirm`,"admin.sites_loading":`Loading sites…`,"admin.field.not_a_number":`Enter a number.`,"admin.field.not_a_time":`Enter a time such as 22:00.`,"admin.field.remove_value":`Remove {value}`,"admin.field.add_value":`Add`,"admin.field.none":`Not set`,"admin.field.choose":`Choose one`,"admin.picker.search":`Search by name or entity ID`,"admin.picker.choose":`Choose a sensor`,"admin.picker.no_match":`No matching entity.`,"admin.picker.narrow":`Type to narrow the list`,"admin.picker.used_by":`Used by {name}`,"admin.picker.missing":`Missing`,"admin.picker.remove":`Remove {name}`,"admin.picker.add":`+ Add`,"admin.picker.add_sensor":`+ Add sensor`,"admin.live.unavailable":`Unavailable`,"admin.error.action_required":`Choose what to do when this load is shed.`,"admin.error.allowed_sources_required":`Choose at least one source.`,"admin.error.band_hysteresis":`Restore above must be higher than shed below.`,"admin.error.band_incomplete":`Enter both values or neither.`,"admin.error.battery_exists":`The site already has a battery.`,"admin.error.battery_level_required":`Choose either a state-of-charge sensor or a voltage sensor.`,"admin.error.cap_required":`Enter a maximum current or a maximum power.`,"admin.error.entity_in_use":`Another load already manages this entity.`,"admin.error.evidence_required":`Choose at least one sensor that shows whether power is there: a power, current or voltage sensor, an on/off sensor or a status sensor.`,"admin.error.hold_needs_switch":`Hold mode needs a switch or toggle helper output. Choose one, or switch to pulse.`,"admin.error.house_load_entity_required":`Choose the house load sensor.`,"admin.error.invalid_duration":`Enter whole minutes greater than 0.`,"admin.error.invalid_format":`This value is not valid.`,"admin.error.invalid_position_map":`Map each state to one of the members.`,"admin.error.invalid_state_map":`Use only connected, running, starting or off as values, in a list of state: value pairs.`,"admin.error.level_in_use":`Another tier already has this level.`,"admin.error.member_in_other_group":`A source can be in only one group.`,"admin.error.members_required":`Choose at least two sources.`,"admin.error.min_v_above_nominal":`The lowest voltage must not be above the nominal voltage.`,"admin.error.name_required":`Enter a name.`,"admin.error.not_power_sensor":`Choose a sensor that reports power in W, kW or MW.`,"admin.error.out_of_range":`Outside the allowed range.`,"admin.error.out_of_range_between":`Enter a value from {min} to {max}{unit}.`,"admin.error.out_of_range_min":`Enter a value of at least {min}{unit}.`,"admin.error.preferred_required":`Choose the preferred source from the members.`,"admin.error.preset_needs_percent":`Presets are in percent. Enter the voltages yourself for a battery measured in volts.`,"admin.error.rated_required":`Enter the rated power, above 0 W.`,"admin.error.role_taken":`This sensor does the same job as another chosen sensor. Choose one sensor for each job.`,"admin.error.sensor_unusable":`This sensor cannot be used here. Choose a power, current or voltage sensor, an on/off sensor or a status sensor.`,"admin.error.threshold_required":`A voltage sensor needs a threshold.`,"admin.error.tier_missing":`This tier no longer exists.`,"admin.error.tolerant_incomplete":`A tolerant cap needs both the allowed overload and how long it is allowed.`,"admin.error.value_required":`Choose a value.`,"admin.error.unknown":`Problem: {code}`,"admin.settings.advanced":`Advanced`,"admin.settings.topic.options.house_load":`House load`,"admin.settings.topic.options.limits":`Limits`,"admin.settings.topic.options.choices":`Choices people get`,"admin.settings.topic.options.notifications":`Notifications`,"admin.settings.topic.options.advanced":`Advanced`,"admin.settings.topic.tier.tier":`Tier`,"admin.settings.topic.tier.advanced":`Advanced`,"admin.settings.topic.load.target":`Device`,"admin.settings.topic.load.action":`When it is switched off`,"admin.settings.topic.load.power":`Power`,"admin.settings.topic.load.advanced":`Advanced`,"admin.field.options.margin_w":`Safety margin`,"admin.field.options.nominal_v":`Mains voltage`,"admin.field.options.battery_floor_pct":`Battery floor`,"admin.field.options.notify_targets":`Send alerts to`,"admin.field.options.override_durations_min":`Keep on for`,"admin.field.options.pause_durations_min":`Pause for`,"admin.field.options.house_load.mode":`How Load Shedder knows it`,"admin.field.options.house_load.entity_id":`House power sensor`,"admin.field.options.restore_gap_s":`Gap between turning devices back on`,"admin.field.options.settle_s":`Wait for readings to settle`,"admin.field.options.slow_sensor_warn_s":`Warn when a sensor is slower than`,"admin.field.options.notify_rate_limit_s":`At most one of each kind every`,"admin.field.tier.name":`Name`,"admin.field.tier.allowed_sources":`Runs on`,"admin.field.tier.preset":`Preset`,"admin.field.tier.shed_below":`Switch off below`,"admin.field.tier.restore_above":`Back on above`,"admin.field.tier.band_applies_on":`Counts while supplied by`,"admin.field.tier.permission_entity":`Only while this is on`,"admin.field.tier.surplus_min_w":`Minimum solar surplus`,"admin.field.tier.stale_policy":`When readings are too old`,"admin.field.load.name":`Name`,"admin.field.load.entity_id":`Device to switch`,"admin.field.load.tier_id":`Tier`,"admin.field.load.order":`Switch-off order in its tier`,"admin.field.load.action":`What Load Shedder does`,"admin.field.load.power_entity":`Power sensor`,"admin.field.load.current_entity":`Current sensor`,"admin.field.load.rated_w":`Rated power`,"admin.field.load.surge_factor":`Start-up surge`,"admin.field.load.min_on_s":`Stays on at least`,"admin.field.load.min_off_s":`Stays off at least`,"admin.field.load.related_entities":`Related entities`,"admin.field.load.override_allowed":`People may keep it on or off by hand`,"admin.field.choice.house_load_mode.none":`Not used`,"admin.field.choice.house_load_mode.measured":`Measured by a sensor`,"admin.field.choice.house_load_mode.derived":`Derived from the supply`,"admin.field.choice.house_load_mode.sum_of_loads":`Sum of the managed loads`,"admin.field.choice.stale_policy.hold":`Keep devices as they are`,"admin.field.choice.stale_policy.shed":`Switch devices off`,"admin.field.choice.tier_preset.none":`No preset`,"admin.field.choice.tier_preset.conservative":`Conservative (25 / 40)`,"admin.field.choice.tier_preset.balanced":`Balanced (35 / 50)`,"admin.field.choice.tier_preset.aggressive":`Aggressive (45 / 60)`,"admin.field.choice.tier_preset.custom":`Custom`,"admin.field.choice.shed_action.turn_off":`Turn off`,"admin.field.choice.shed_action.set_hvac_mode":`Set the HVAC mode`,"admin.field.choice.shed_action.set_preset":`Set the preset`,"admin.field.choice.shed_action.set_temperature":`Set the temperature`,"admin.field.choice.shed_action.set_operation_mode":`Set the operation mode`,"admin.field.choice.shed_action.set_water_temperature":`Set the water temperature`,"admin.field.choice.shed_action.set_number":`Set the number`,"admin.field.choice.shed_action.set_option":`Select an option`,"admin.settings.allow_battery_hint":`This only counts while {name} may run on the battery.`,"admin.settings.allow_battery":`Allow battery`,"admin.settings.action_value":`Value`,"admin.settings.section.options":`Site options`,"admin.settings.section.sources":`Sources`,"admin.settings.section.input_groups":`Input groups`,"admin.settings.section.tiers":`Tiers`,"admin.settings.section.loads":`Loads`,"admin.settings.add_load":`+ Add load`,"admin.settings.remove":`Remove`,"admin.settings.open_in_ha":`Open in Home Assistant`,"admin.settings.move_up":`Move {name} up`,"admin.settings.move_down":`Move {name} down`,"admin.settings.drag":`Drag to reorder`,"admin.settings.moved":`{name} moved to position {position}`,"admin.settings.remove_tier_title":`Remove tier {name}? It still has loads.`,"admin.settings.move_loads_to":`Move its loads to`,"admin.settings.remove_loads_too":`Remove them too`,"admin.settings.action_reset":`The target changed, so the shed action was reset.`,"admin.settings.remove_source_title":`Remove source {name}? It is still in use.`,"admin.settings.take_out_of_them":`Remove it and take it out of them`,"admin.settings.used_by_tiers":`Allowed in tiers: {names}`,"admin.settings.used_by_groups":`Member of input groups: {names}`,"admin.settings.remove_group_too":`Also remove input group {name}, which would be left with one source`,"admin.settings.new_tier":`New tier`,"admin.settings.new_load":`New load`,"admin.settings.state_map.state":`State {state}`,"admin.settings.state_map.unmapped":`Not mapped`,"admin.settings.state_map.title":`What each state of {name} means`,"admin.settings.state_map.help":`States left "Not mapped" are treated as unknown.`,"admin.settings.work_out_roles":`Work out roles`,"admin.settings.reverse_direction":`Reverse direction`,"admin.settings.roles_stale":`Sensors changed — work out roles again`,"admin.settings.role.flow":`power flow`,"admin.settings.role.line_live":`line presence (on/off)`,"admin.settings.role.status":`status`,"admin.settings.role.hint":`hint`,"admin.settings.role.line_voltage":`line voltage (shows the line is live)`,"admin.settings.role.voltage":`voltage (converts between watts and amps)`,"admin.settings.role.current":`current`,"admin.settings.role.soc":`state of charge`,"admin.settings.role.battery_voltage":`battery voltage`,"admin.settings.role.battery_power":`battery power`,"admin.settings.role.capacity":`capacity`,"admin.settings.role.solar":`solar power`,"admin.settings.role_short.flow":`power it supplies`,"admin.settings.role_short.line_live":`shows it's live`,"admin.settings.role_short.line_live_generator":`shows it runs`,"admin.settings.role_short.line_voltage":`shows it's live`,"admin.settings.role_short.line_voltage_generator":`shows it runs`,"admin.settings.role_short.status":`its status`,"admin.settings.role_short.hint":`a hint`,"admin.settings.role_short.voltage":`voltage`,"admin.settings.role_short.current":`current`,"admin.settings.role_short.soc":`charge`,"admin.settings.role_short.battery_voltage":`battery voltage`,"admin.settings.role_short.battery_power":`battery power`,"admin.settings.role_short.capacity":`capacity`,"admin.settings.role_short.solar":`solar power`,"admin.settings.note.battery_voltage_dropped":`The battery voltage sensor is ignored because a state-of-charge sensor was chosen.`,"admin.settings.note.cannot_tell_apart":`Load Shedder cannot tell the two sources apart without a sensor of their own; while the input is live it assumes the tighter limit.`,"admin.settings.note.slow_sensor":`This sensor updates slowly, so a strict cap may react too late. If the inverter enforces the limit itself, set that under Breaker limit; otherwise choose a faster flow sensor.`,"admin.settings.suggest_failed":`Could not look up this target. Pick it again once the entity exists.`,"admin.settings.changes_region":`Unsaved changes`,"admin.settings.count":`{count} changes`,"admin.settings.count_one":`1 change`,"admin.settings.problem_count":`{count} problems`,"admin.settings.problem_count_one":`1 problem`,"admin.settings.show":`Show`,"admin.settings.discard":`Discard`,"admin.settings.save":`Save`,"admin.settings.saving":`Saving…`,"admin.settings.conflict":`This site was changed somewhere else, so your edits cannot be saved on top of it. Affected:`,"admin.settings.reload":`Reload`,"admin.settings.keep_editing":`Keep my edits for now`,"admin.settings.discard_confirm":`Discard all your unsaved changes?`,"admin.settings.leave_confirm":`Your unsaved changes stay in this browser tab. Leave this page?`,"admin.settings.remove_warning":`Removing deletes the devices, entities and history of these items:`,"admin.settings.earlier_problems":`This site has problems saved earlier. Fix them to save.`,"admin.settings.restore":`You have unsaved changes from earlier in this browser tab.`,"admin.settings.restore_action":`Restore`,"admin.settings.restore_stale":`Your earlier unsaved changes no longer fit this site and were dropped.`,"admin.settings.save_failed":`Saving failed; nothing was changed`,"admin.settings.not_back":`The site has not come back after saving (state: {state}). Check it in Home Assistant.`,"admin.settings.not_loaded":`This site is not loaded right now. Your changes are kept.`,"admin.settings.load_failed":`The site could not be read. Trying again…`,"admin.settings.reloading":`Saved. Reloading the site…`,"admin.settings.loading":`Loading the site…`,"admin.settings.entry_state.loaded":`Loaded`,"admin.settings.entry_state.setup_in_progress":`Setting up`,"admin.settings.entry_state.setup_error":`Setup failed`,"admin.settings.entry_state.setup_retry":`Waiting to retry setup`,"admin.settings.entry_state.not_loaded":`Not loaded`,"admin.settings.entry_state.failed_unload":`Unload failed`,"admin.settings.entry_state.migration_error":`Migration failed`,"admin.settings.entry_state.unload_in_progress":`Unloading`,"admin.settings.topic.source.sensors":`Name and sensors`,"admin.settings.topic.source.limit":`Breaker limit`,"admin.settings.topic.source.generator":`Generator control`,"admin.settings.topic.source.advanced":`Advanced`,"admin.settings.sub.how_it_starts":`How it starts`,"admin.settings.sub.when_to_run":`When to run it`,"admin.settings.more.limits":`More limit settings`,"admin.settings.more.quiet":`Quiet hours`,"admin.settings.more.runtimes":`Run times and failure checks`,"admin.settings.more.input_sensors":`Input and position sensors`,"admin.settings.gate.generator":`Load Shedder starts and stops the generator`,"admin.settings.gate.generator_off":`Off: you start it yourself. Turn on to choose the switch that starts it, and when.`,"admin.placeholder.no_limit":`No limit`,"admin.help.source.group":`Pick the other source when both reach the house through the same inverter input.`,"admin.help.source.sensors_grid":`Load Shedder reads these to tell whether the grid is live and how much it supplies.`,"admin.help.input_group.members":`Sources that reach the house through this one inverter input.`,"admin.help.input_group.mode":`Automatic: a transfer switch picks the source by itself.`,"admin.help.input_group.preferred":`The source the switch chooses when both are there.`,"admin.help.source.sensors_generator":`Load Shedder reads these to tell whether the generator is running and how much it supplies.`,"admin.help.source.sensors_solar":`Load Shedder uses solar power to keep devices on when there is a surplus.`,"admin.help.source.advanced":`Power flow, line live and voltage tuning, and what each state of a status sensor means.`,"admin.help.source.cap.target_pct":`Load Shedder starts switching devices off above {pct} % of the breaker: {amps} A here.`,"admin.help.source.cap.inverter_limit_entity":`A sensor that states the current the inverter allows from this source.`,"admin.help.source.cap.profile":`Some breakers hold a small overload for a while. Load Shedder then waits before switching devices off.`,"admin.help.source.generator.output_mode":`Hold: the switch stays on while the generator should run. Pulse: a short press starts it and another stops it.`,"admin.help.source.generator.warmup_s":`Load Shedder waits this long after it starts before it counts on its power.`,"admin.help.source.generator.household_may_start":`Shows Start and Stop for this generator on the household panel.`,"admin.help.source.voltage.min_v":`Below this the line counts as not live.`,"admin.settings.topic.input_group.members":`Name and sources`,"admin.settings.topic.input_group.mode":`How the input switches`,"admin.field.source.name":`Name`,"admin.field.source.sensors":`Sensors`,"admin.field.source.group":`Shares an inverter input with`,"admin.field.source.cap.max_current_a":`Breaker size`,"admin.field.source.cap.max_power_w":`Maximum power`,"admin.field.source.cap.target_pct":`Stay below`,"admin.field.source.cap.profile":`When the limit is passed`,"admin.field.source.cap.tolerant_over_pct":`Allowed overload`,"admin.field.source.cap.tolerant_duration_s":`For up to`,"admin.field.source.cap.inverter_enforced":`The inverter limits what it draws from this source`,"admin.field.source.cap.inverter_limit_entity":`Inverter's limit for this source (optional)`,"admin.field.source.generator.output_entity":`Start switch`,"admin.field.source.generator.output_mode":`How the switch works`,"admin.field.source.generator.starting":`Starting sensor`,"admin.field.source.generator.starting.state_map":`Starting sensor states`,"admin.field.source.generator.warmup_s":`Warm-up`,"admin.field.source.generator.start_soc_below":`Start when battery below`,"admin.field.source.generator.start_load_above_w":`Start when house load above`,"admin.field.source.generator.start_permission_entity":`Start permission`,"admin.field.source.generator.stop_soc_above":`Stop when battery above`,"admin.field.source.generator.stop_load_below_w":`Stop when house load below`,"admin.field.source.generator.stop_when_source_available":`Stop when this source is back`,"admin.field.source.generator.quiet_start":`Quiet hours from`,"admin.field.source.generator.quiet_end":`Quiet hours until`,"admin.field.source.generator.quiet_start_soc_below":`Quiet hours: start when battery below`,"admin.field.source.generator.quiet_start_load_above_w":`Quiet hours: start when house load above`,"admin.field.source.generator.min_run_s":`Minimum run`,"admin.field.source.generator.max_run_s":`Maximum run`,"admin.field.source.generator.cooldown_s":`Cool-down`,"admin.field.source.generator.rest_s":`Rest`,"admin.field.source.generator.fail_start_s":`Failed start after`,"admin.field.source.generator.fail_stop_s":`Failed stop after`,"admin.field.source.generator.household_may_start":`The household may start it`,"admin.field.source.flow.threshold":`Power flow threshold`,"admin.field.source.flow.sign":`Power flow direction`,"admin.field.source.flow.max_age_s":`Power flow maximum age`,"admin.field.source.evidence:line_live.threshold":`Line live threshold`,"admin.field.source.evidence:line_live.on_states":`Line live states`,"admin.field.source.evidence:line_live.max_age_s":`Line live maximum age`,"admin.field.source.evidence:hint.entity_id":`Hint sensor`,"admin.field.source.evidence:status.state_map":`Status sensor states`,"admin.field.source.evidence:hint.state_map":`Hint sensor states`,"admin.field.source.voltage.nominal_v":`Nominal voltage`,"admin.field.source.voltage.min_v":`Lowest voltage`,"admin.field.source.voltage.pf_estimate":`Power factor`,"admin.field.source.battery.power_sign":`Power direction`,"admin.field.source.battery.capacity_kwh":`Capacity`,"admin.field.source.battery.inverter_output_entity":`Output power sensor (optional)`,"admin.field.input_group.name":`Name`,"admin.field.input_group.members":`Sources`,"admin.field.input_group.add_source":`+ Add source`,"admin.field.input_group.mode":`How the input switches`,"admin.field.input_group.input_present.entity_id":`Input sensor`,"admin.field.input_group.input_present.threshold":`Threshold`,"admin.field.input_group.input_present.on_states":`On states`,"admin.field.input_group.input_present.max_age_s":`Maximum age`,"admin.field.input_group.preferred":`Preferred source`,"admin.field.input_group.position.entity_id":`Position sensor`,"admin.field.choice.cap_profile.strict":`Act at once`,"admin.field.choice.cap_profile.tolerant":`Allow a short overload`,"admin.field.choice.output_mode.hold":`Hold`,"admin.field.choice.output_mode.pulse":`Pulse`,"admin.field.choice.sign.normal":`Normal`,"admin.field.choice.sign.reversed":`Reversed`,"admin.field.choice.group_mode.manual":`By hand`,"admin.field.choice.group_mode.ats":`Automatic switch`,"admin.field.choice.status_value.connected":`Connected`,"admin.field.choice.status_value.running":`Running`,"admin.field.choice.status_value.starting":`Starting`,"admin.field.choice.status_value.off":`Off`,"admin.settings.add_source":`+ Add power source`,"admin.settings.source_kind":`What kind of power source?`,"admin.field.choice.source_kind.grid":`Grid`,"admin.field.choice.source_kind.generator":`Generator`,"admin.field.choice.source_kind.battery":`Battery`,"admin.field.choice.source_kind.solar":`Solar`,"admin.settings.breaker_size":`Breaker size`,"admin.settings.sensors_help":`Pre-filled with the sensors that look like they belong to this source. Load Shedder works out what each one tells it.`,"admin.settings.breaker_help":`The rest of the limit settings are on the source's own page once it is added.`,"admin.settings.generator_later":`You can turn this on now or later on its page.`,"admin.settings.shares_input_with":`Shares an inverter input with`,"admin.settings.shares_none":`Does not share`,"admin.settings.input_sensor":`Sensor that shows the shared input is live`,"admin.settings.position_map":`Which source is connected in each state`,"admin.settings.use_map":`Use this map`,"admin.settings.working":`Working out the roles…`,"admin.settings.add_to_changes":`Add to changes`,"admin.settings.new_source":`New power source`,"admin.settings.new_group":`New input group`,"admin.error.infer_failed":`Load Shedder could not work this out. Try again.`,"admin.error.other_source_edited":`{name} has unsaved changes — save or revert them first.`,"admin.settings.add_group":`+ Add input group`,"admin.settings.shared.none":`Does not share an input`,"admin.settings.shared.join":`Join {name}`,"admin.settings.shared.form":`Share with {name}`,"admin.settings.group_must_go":`Leaving leaves this input group with one source, so the group has to go too.`,"admin.settings.remove_group":`Remove the group`,"admin.settings.position_sensor":`Sensor that shows which source is connected`,"admin.setup.title":`Finish setup`,"admin.setup.count":`· {done} of {total} done`,"admin.setup.step_sources":`Add power sources`,"admin.setup.step_problems":`Fix problems`,"admin.setup.step_tiers":`Create tiers`,"admin.setup.step_loads":`Add loads`,"admin.setup.step_monitor":`Turn off monitor only`,"admin.setup.about_sources":`where the house gets its power`,"admin.setup.about_tiers":`groups that switch off together`,"admin.setup.about_loads":`the devices Load Shedder switches`,"admin.setup.about_monitor":`let Load Shedder switch devices`,"admin.setup.sources_count":`Sources: {n}`,"admin.setup.fix":`Fix`,"admin.setup.fix_item":`Fix {name}`,"admin.setup.start":`Start`,"admin.setup.turn_off":`Turn off`,"admin.power.title":`Power now`,"admin.power.w":`{value} W`,"admin.power.kw":`{value} kW`,"admin.power.v":`{value} V`,"admin.power.unknown":`Can't tell which source supplies the house`,"admin.power.a":`{value} A`,"admin.power.of.grid":`{used} of the grid's {size}`,"admin.power.of.generator":`{used} of the generator's {size}`,"admin.power.of.inverter":`{used} of the inverter's {size}`,"admin.power.mark":`Switches devices off from {target}`,"admin.power.over":`Over the limit · switches devices off from {target}`,"admin.power.limit_fallback":`{sensor} isn't reading. Using the {size} you entered.`,"admin.power.limit_none":`No inverter limit: Load Shedder can't protect your inverter from overload.`,"admin.power.limit_unknown":`Inverter limit unknown: {sensor} isn't reading. Load Shedder can't protect your inverter until it does.`,"admin.power.open":`Open`,"admin.shedding.title":`Shedding`,"admin.shedding.none":`Nothing switched off`,"admin.shedding.switched_off":`Devices switched off: {n}`,"admin.shedding.monitor_only":`Monitor only`,"admin.status.monitor_only":`monitor only`,"admin.setup.start_step":`Start: {step}`,"admin.setup.turn_off_monitor":`Turn off monitor only`,"admin.source.cant_tell":`Can't tell: no sensor shows it`,"admin.source.not_live":`Not live`,"admin.source.live":`Live`,"admin.source.problem":`Problem`,"admin.battery.percent":`{soc} %`,"admin.generator.start":`Start`,"admin.generator.stop":`Stop`,"admin.generator.start_named":`Start {name}`,"admin.generator.stop_named":`Stop {name}`,"admin.action.clear_failed_start_named":`Clear failed start: {name}`,"admin.action.clear_lockout_named":`Clear lockout: {name}`,"admin.load.back_in":`back in about {eta}`,"admin.load.why":`Why`,"admin.tiers.title":`Tiers and loads`,"admin.tiers.create":`Create a tier`,"admin.details.title":`Details`,"admin.details.subtitle":`How Load Shedder decided`,"admin.details.supply_value":`{source}: {evidence}`,"admin.details.also_possible":`Also possible`,"admin.details.none":`None`,"admin.details.room":`{name} room`,"admin.details.room_left":`{room} left`,"admin.details.room_target":`{room} left before the {target} target`,"admin.details.battery":`Battery`,"admin.details.readings":`Readings update`,"admin.details.every_min":`about every {n} min`,"admin.details.every_s":`about every {n} s`,"admin.details.limit":`Active limit: {value}`,"admin.supply.removed":`Removed device or source`,"admin.details.room_over":`over by {room}`,"admin.details.room_over_target":`over by {room} past the {target} target`,"admin.row.sensors.one":`{count} sensor`,"admin.row.sensors.other":`{count} sensors`,"admin.row.devices.one":`{count} device`,"admin.row.devices.other":`{count} devices`,"admin.row.band":`Off below {shed} {unit} battery, back on above {restore} {unit}`,"admin.row.runs_on":`runs on {names}`,"admin.row.no_sources":`No sources yet`,"admin.row.no_device":`No device chosen yet`,"admin.sources.title":`Power sources`,"admin.sources.groups_line":`Sources that reach the house through the same inverter input.`,"admin.sources.empty.title":`No power sources yet`,"admin.sources.empty.text":`Add the grid, a generator, a battery or solar so Load Shedder knows what supplies the house.`,"admin.sources.problem":`{name}:`,"admin.row.changed":`Changed`,"admin.row.will_be_removed":`Will be removed`,"admin.row.problems.one":`Problem`,"admin.row.problems.other":`{count} problems`,"admin.row.undo":`Undo`,"admin.tiers.empty.title":`No tiers yet`,"admin.tiers.empty.text":`A tier is a group of devices that Load Shedder switches off together. Create one to start.`,"admin.tiers.add":`+ Create tier`,"admin.loads.empty.title":`No loads yet`,"admin.loads.empty.text":`Add the devices Load Shedder may switch off.`,"admin.loads.no_tier.title":`Create a tier first`,"admin.loads.no_tier.text":`Every load belongs to a tier, so the tier decides when it is switched off.`,"admin.loads.go_tiers":`Go to Tiers`,"admin.item.menu_label":`More actions for {name}`,"admin.item.revert.source":`Revert changes to this source`,"admin.item.revert.tier":`Revert changes to this tier`,"admin.item.revert.load":`Revert changes to this load`,"admin.item.revert.input_group":`Revert changes to this input group`,"admin.settings.topic.source.inverter":`Inverter`,"admin.help.source.battery.advanced":`Capacity and power direction.`,"admin.help.source.battery.inverter_limit":`The most your inverter can supply at once. Load Shedder switches devices off before the house goes over it while it runs on the battery.`,"admin.help.source.battery.inverter_output":`Without it Load Shedder uses the house power.`,"admin.field.source.battery.inverter_max_output":`Maximum output`,"admin.inverter.no_limit":`No inverter limit: Load Shedder can't protect your inverter from overload.`,"admin.inverter.mode_number":`Enter a number`,"admin.inverter.mode_sensor":`Use a sensor`,"admin.inverter.found":`Found in Home Assistant: {name} · {value}`,"admin.inverter.use_it":`Use it`,"admin.inverter.use_it_named":`Use {name}`,"admin.setup.recommended":`Recommended: set your inverter's maximum output`,"admin.setup.recommended_about":`so Load Shedder can protect it while on battery`,"admin.setup.set_it":`Set it`,"admin.setup.set_it_about":`Set your inverter's maximum output`,"admin.power.recommended":`Set your inverter's maximum output so Load Shedder can protect it.`,"admin.now.title":`Right now`,"admin.now.keep":`Keep it`,"admin.now.on_for":`On for {duration}`,"admin.now.off":`Off`,"admin.now.keep_help":`Takes effect at once. It is not part of your unsaved changes. Automatic lets Load Shedder decide again.`,"admin.now.not_allowed":`People can't keep this device on or off by hand. Turn that on under Advanced.`,"admin.now.save_to_apply":`Save to apply your change to this.`,"admin.now.locked_help":`Load Shedder leaves it alone until you clear the lockout.`,"admin.now.until":`until {time}`,"admin.now.keep_unavailable":`Keeping it on or off isn't available right now.`,"admin.field.tier.position":`Switched off`,"admin.settings.topic.tier.band":`Battery`,"admin.settings.topic.tier.devices":`Devices in this tier`,"admin.help.tier.position":`Change the order on the Tiers page.`,"admin.help.tier.allowed_sources":`Its devices may stay on while one of these supplies the house. Choose at least one.`,"admin.help.tier.preset":`{list}, or your own values.`,"admin.help.tier.advanced":`Only while a switch is on, minimum solar surplus, and what to do when readings are too old.`,"admin.settings.more.battery":`More battery settings`,"admin.tier.position.first":`First, before {names}`,"admin.tier.position.last":`Last, after {names}`,"admin.tier.position.middle":`After {before}, before {after}`,"admin.tier.position.only":`The only tier`,"admin.settings.topic.load.now":`Right now`,"admin.help.load.entity_id":`One device can belong to one load only.`,"admin.help.load.order":`Lower numbers are switched off first. Leave empty to put it last.`,"admin.help.load.action":`The choices come from the device: turn it off, or change a setting that uses less power.`,"admin.help.load.power_entity":`Load Shedder reads how much it uses right now.`,"admin.help.load.rated_w":`Typical power while on. Used as its size when there is no reading.`,"admin.help.load.surge_factor":`How many times its rated power it draws when it starts: 3 for a compressor, 1 for a heater.`,"admin.help.load.min_times":`Protects compressors.`,"admin.help.load.override_allowed":`Shows the "Keep it" choices for this device.`,"admin.help.load.advanced":`Start-up surge, minimum on and off times, related entities, and whether people may keep it on or off by hand.`,"admin.picker.add_entity":`+ Add entity`,"admin.field.load.action_value.set_temperature":`Temperature`,"admin.field.load.action_value.set_water_temperature":`Water temperature`,"admin.field.load.action_value.set_hvac_mode":`HVAC mode`,"admin.field.load.action_value.set_preset":`Preset`,"admin.field.load.action_value.set_operation_mode":`Operation mode`,"admin.field.load.action_value.set_number":`Number`,"admin.field.load.action_value.set_option":`Option`,"admin.help.options.margin_w":`Kept free below every limit.`,"admin.help.options.battery_floor_pct":`Devices are switched off before the battery falls below this.`,"admin.help.options.nominal_v":`Used to turn amps into watts.`,"admin.help.options.house_load.mode":`Other choices: worked out from the supply, or the sum of the managed devices.`,"admin.help.options.override_durations_min":`Offered when someone keeps a device on by hand.`,"admin.help.options.pause_durations_min":`Offered when someone pauses load shedding on the household panel.`,"admin.help.options.advanced":`Timing: the gap between turning devices back on, how long readings settle, and when a sensor counts as slow.`,"admin.menu.import":`Import settings`,"admin.menu.import_dirty":`Save or discard your changes first`,"admin.import.title":`Import settings`,"admin.import.choose.title":`Choose a file`,"admin.import.choose.intro":`Replaces the sources, input groups, tiers, loads and site options of {site} with the ones in a file exported from Load Shedder. You see what changes before anything is replaced.`,"admin.import.choose.button":`Choose file`,"admin.import.choose.hint":`A .json file from "Export settings"`,"admin.import.choose.export_line":`To keep a copy of the current settings, export them first.`,"admin.import.preview.title":`What changes`,"admin.import.another":`Choose another file`,"admin.import.group.added":`Added`,"admin.import.group.changed":`Changed`,"admin.import.group.removed":`Removed`,"admin.import.group.options":`Site options`,"admin.import.kind.source":`power source`,"admin.import.kind.input_group":`input group`,"admin.import.kind.tier":`tier`,"admin.import.kind.load":`load`,"admin.import.other_settings":`Other settings`,"admin.import.other_items":`An item in the file`,"admin.import.remove_warning":`Removing an item deletes its device and the history of its entities in Home Assistant.`,"admin.import.note":`Items unchanged by the file are not listed. Monitor only is never taken from a file: the site keeps its current setting.`,"admin.import.cancel":`Cancel`,"admin.import.replace":`Replace this site's configuration`,"admin.import.error.heading":`This file can't be imported`,"admin.import.error.unknown_entities":`These entities don't exist in Home Assistant: {entities}`,"admin.import.error.id_clash":`Some of its items already belong to another site, {site}: {names}`,"admin.import.error.retyped":`Some items in the file have a different type here: {names}`,"admin.import.error.problems.one":`The file has {count} problem`,"admin.import.error.problems.other":`The file has {count} problems`,"admin.import.error.fix_hint":`Fix them in the site the file came from and export it again.`,"admin.import.error.nothing_changed":`Nothing was changed.`,"admin.import.error.not_a_file":`This isn't a settings file from Load Shedder.`,"admin.import.error.newer_version":`This file comes from a newer version of Load Shedder. Update Load Shedder first.`,"admin.import.error.failed":`The file could not be checked: {message}`,"admin.import.confirm.title":`Replace the configuration of {site}?`,"admin.import.confirm.body":`{added}, {changed} and {removed}.`,"admin.import.confirm.added.one":`{count} item is added`,"admin.import.confirm.added.other":`{count} items are added`,"admin.import.confirm.removed_names.one":`{names}'s device and history are deleted.`,"admin.import.confirm.removed_names.other":`{names}: their devices and history are deleted.`,"admin.import.confirm.undone":`This can't be undone.`,"admin.import.confirm.replace":`Replace`,"admin.import.conflict":`The settings of {site} changed since this preview. Nothing was replaced.`,"admin.import.preview_again":`Preview again`,"admin.import.error.replace_failed":`The configuration could not be replaced: {message}`,"admin.import.done":`Settings imported`,"admin.import.confirm.changed.one":`{count} changed`,"admin.import.confirm.changed.other":`{count} changed`,"admin.import.confirm.removed.one":`{count} removed`,"admin.import.confirm.removed.other":`{count} removed`,"admin.import.error.lost":`Lost the connection before Home Assistant answered. The configuration may have been replaced.`},ar:{"common.not_set_up":`Load Shedder غير مُعدّ`,"common.site_missing":`لم يُعثر على الموقع المحدد`,"common.several_sites":`يوجد أكثر من موقع. يُعرض الأول؛ اختر موقعًا من إعدادات البطاقة.`,"common.showing_site":`المعروض: {name}.`,"common.error":`فشل الإجراء: {message}`,"common.error_generic":`فشل الإجراء`,"duration.min":`{n} د`,"duration.hour":`{n} س`,"duration.hour_min":`{h} س {m} د`,"supply.title":`التغذية`,"supply.runtime":`يتبقى نحو {hours}`,"supply.runtime_none":`يتبقى أقل من دقيقة`,"supply.monitor_only":`المراقبة فقط: لا يتم فصل أي حمل`,"shedding.title":`فصل الأحمال`,"shedding.mode":`وضع فصل الأحمال`,"shedding.on":`يعمل`,"shedding.off":`متوقف`,"shedding.off_for":`متوقف {duration}`,"shedding.tiers_off":`مستويات مفصولة: {n}`,"shedding.status_supply":`يعمل على {supply}`,"shedding.supply_unknown":`التغذية غير متاحة`,"shedding.limit_pct":`{pct} % من الحد`,"shedding.limit_unknown":`الحد غير معروف`,"shedding.limit_missing_battery":`حد البطارية غير معروف`,"shedding.meter_name":`حمل التغذية`,"shedding.paused_until":`متوقف مؤقتًا حتى {time}`,"shedding.paused_open":`متوقف مؤقتًا حتى إعادة التفعيل`,"shedding.paused":`متوقف مؤقتًا`,"shedding.pause_unavailable":`الإيقاف المؤقت غير متاح الآن`,"tiers.title":`المستويات`,"tiers.level":`المستوى {level}`,"tiers.state.on":`متصل`,"tiers.state.switched_off":`مفصول`,"tiers.state.overload_only":`فقط عند الحمل الزائد`,"tiers.state.unknown":`غير معروف`,"tiers.back":`يُعاد وصله خلال نحو {eta}`,"tiers.order":`· يُفصل بدءًا من المستوى {level} فما فوق`,"tiers.turned_off_by":`أوقفه {name} عند {time}`,"tiers.turned_off_at":`أُوقف عند {time}`,"tiers.devices":`الأحمال في {name}`,"tiers.switch":`فصل عند انخفاض البطارية: {name}`,"tiers.refuses":`تبقى مفصولة عند الحاجة: {names}`,"tiers.empty_heading":`لم يتم إعداد Load Shedder بعد`,"tiers.empty_text":`اطلب من مدير Home Assistant إعداده.`,"tiers.empty_text_admin":`أضف مصادر الطاقة والمستويات والأحمال من لوحة الإدارة.`,"tiers.open_admin":`فتح لوحة الإدارة`,"state.on":`يعمل`,"state.shed":`مفصول`,"state.restoring":`تتم إعادة الوصل`,"state.override":`تجاوز`,"state.locked_out":`مقفل`,"state.unmanaged":`غير مُدار`,"state.undetermined":`غير محدد`,"state.unavailable":`غير متاح`,"load.turn_on_now":`تشغيل الآن`,"load.turn_on_now_named":`تشغيل الآن · {duration}، {name}`,"load.requested":`تم الطلب…`,"load.state_kept_on":`مُبقى موصولًا`,"load.state_kept_off":`مُبقى مفصولًا`,"load.cancel":`إلغاء`,"load.cancel_named":`إلغاء: يعود {name} إلى الوضع التلقائي`,"load.kept_on_until":`مُبقى موصولًا حتى {time}`,"load.override_unavailable":`التجاوز غير متاح`,"override.automatic":`تلقائي`,"override.keep_on":`إبقاؤه مشغّلًا {duration}`,"override.keep_off":`إبقاؤه متوقفًا`,"generator.start":`تشغيل المولّد`,"generator.stop":`إيقاف المولّد`,"generator.state.idle":`خامل`,"generator.state.start_requested":`طُلب التشغيل`,"generator.state.starting":`جارٍ بدء التشغيل`,"generator.state.running":`قيد التشغيل`,"generator.state.cooldown":`قيد التبريد`,"generator.state.failed":`فشل`,"generator.state.unavailable":`غير متاح`,"banner.connection_lost":`انقطع الاتصال`,"banner.reload_needed":`تم تحديث التكامل. أعد تحميل هذه الصفحة.`,"banner.reload":`إعادة التحميل`,"panel.site":`الموقع`,"panel.admin":`لوحة الإدارة`,"panel.title_site":`Load Shedder · {site}`,"panel.menu":`القائمة`,"panel.connecting":`جارٍ الاتصال بالتحديثات الحية…`,"card.site":`الموقع`,"card.title":`العنوان`,"card.show_generators":`إظهار المولّدات`,"card.show_pause":`إظهار التحكم بالإيقاف المؤقت`,"card.show_tiers":`إظهار المستويات`,"admin.site":`الموقع`,"admin.sites_empty":`لا توجد مواقع مُعدّة`,"admin.not_admin":`هذه اللوحة للمشرفين فقط`,"admin.title":`Load Shedder`,"admin.nav.overview":`نظرة عامة`,"admin.nav.activity":`النشاط`,"admin.nav.back":`رجوع`,"admin.nav.set_up":`للإعداد`,"admin.section.sources.intro":`من أين يحصل المنزل على الطاقة، والمداخل التي تتشاركها المصادر.`,"admin.section.tiers.intro":`مجموعات أجهزة تُفصل معًا، بالترتيب.`,"admin.section.loads.intro":`الأجهزة التي يفصلها Load Shedder، حسب المستوى.`,"admin.section.options.intro":`إعدادات الموقع بأكمله.`,"admin.menu.more":`مزيد من الإجراءات`,"admin.menu.export":`تصدير الإعدادات`,"admin.menu.release_all":`رفع الفصل عن كل الأجهزة المفصولة`,"admin.check.supply":`التغذية`,"admin.check.tier":`مستوى الأولوية`,"admin.check.guard":`حماية الحمل الزائد`,"admin.check.restore":`إعادة الوصل`,"admin.check.lockout":`القفل`,"admin.check.override":`التجاوز`,"admin.check.release":`رفع الفصل`,"admin.check.monitor_only":`المراقبة فقط`,"admin.result.ok":`سليم`,"admin.result.blocks":`يمنع`,"admin.result.info":`ملاحظة`,"admin.why.title":`لماذا الآن`,"admin.why.eta":`متوقع {time}`,"admin.source.title":`المصادر`,"admin.source.starting":`جارٍ بدء التشغيل`,"admin.action.release_all":`رفع الفصل عن الكل`,"admin.action.cancel_release":`إلغاء رفع الفصل`,"admin.action.monitor_only_on":`تشغيل وضع المراقبة فقط`,"admin.action.monitor_only_off":`إيقاف وضع المراقبة فقط`,"admin.action.clear_lockout":`مسح القفل`,"admin.action.clear_failed_start":`مسح فشل التشغيل`,"admin.action.confirm":`تأكيد`,"admin.action.cancel":`إلغاء`,"admin.confirm.release_all":`رفع الفصل عن كل الأحمال المفصولة؟ تتم إعادة وصلها تباعًا، وقد يحدث حمل زائد على التغذية.`,"admin.confirm.monitor_only_on":`تشغيل وضع المراقبة فقط؟ لن يُفصل أي حمل أو يُوصل حتى تُوقفه.`,"admin.confirm.monitor_only_off":`إيقاف وضع المراقبة فقط؟ ستُفصل الأحمال وتُوصل من جديد.`,"admin.banner.removed":`أُزيل هذا الموقع. اختر موقعًا آخر.`,"admin.banner.site_not_loaded":`الموقع المطلوب غير محمّل. يُعرض الموقع الأول بدلًا منه.`,"admin.banner.render_error":`تعذّر عرض هذه الواجهة. استخدم إجراءات load_shedder.* في أدوات المطور بدلًا منها.`,"admin.empty.sources":`لا توجد مصادر`,"admin.empty.tiers":`لا توجد مستويات أولوية`,"admin.empty.checks":`لا توجد فحوصات`,"admin.trace.filter.all":`الكل`,"admin.trace.filter.applied":`تم`,"admin.trace.filter.would":`كان سيُنفَّذ`,"admin.trace.filter.refused":`مرفوض`,"admin.trace.filter.failed":`فشل`,"admin.export.title":`تصدير الإعدادات`,"admin.export.failed":`فشل التصدير: {message}`,"admin.supply.candidates":`المصادر المرشحة: {names}`,"admin.supply.evidence":`الدلائل: {text}`,"admin.source.watts":`{value} W`,"admin.source.amps":`{value} A`,"admin.source.over_target":`فوق الهدف`,"admin.source.over_cap":`فوق الحد الفعّال`,"admin.tier.level":`الرتبة {level}`,"admin.load.tier_missing":`مستوى الأولوية مفقود`,"admin.load.why_toggle":`لماذا الآن: {name}`,"admin.trace.filter_target":`الجهاز أو المصدر`,"admin.trace.filter_outcome":`النتيجة`,"admin.trace.target_removed":`جهاز أو مصدر محذوف`,"admin.trace.show_forget":`عرض الإدخالات الداخلية`,"admin.trace.action.shed":`تم فصل {target}`,"admin.trace.action.restore":`أُعيد وصل {target}`,"admin.trace.action.gen_start":`تم تشغيل {target}`,"admin.trace.action.gen_stop":`تم إيقاف {target}`,"admin.trace.action.forget":`{target}: تم نسيان الحالة`,"admin.trace.action.tier_off":`{target}: تم إيقاف فصل الأحمال`,"admin.trace.action.tier_on":`{target}: أُعيد تفعيل فصل الأحمال`,"admin.trace.action.floor_reset":`{target}: إعادة ضبط الحد الأدنى للبطارية`,"admin.section.activity.intro":`ما فعله Load Shedder ولماذا. الأحدث أولاً.`,"admin.trace.day.today":`اليوم`,"admin.trace.day.yesterday":`أمس`,"admin.trace.empty.nothing.title":`لا نشاط بعد`,"admin.trace.empty.nothing.text":`تظهر القرارات هنا عندما ينفّذ Load Shedder إجراءً أو كان سينفّذه. المراقبة فقط تسجّل ما كان سيفعله.`,"admin.trace.empty.none.title":`لا شيء يطابق هذه المرشّحات`,"admin.trace.empty.none.text":`غيّر المرشّحات لرؤية المزيد مما فعله Load Shedder.`,"admin.trace.show_all":`عرض الكل`,"admin.confirm.title":`تأكيد`,"admin.sites_loading":`جارٍ تحميل المواقع…`,"admin.field.not_a_number":`أدخل رقمًا.`,"admin.field.not_a_time":`أدخل وقتًا مثل ٢٢:٠٠.`,"admin.field.remove_value":`إزالة {value}`,"admin.field.add_value":`إضافة`,"admin.field.none":`غير محدد`,"admin.field.choose":`اختر واحدًا`,"admin.picker.search":`ابحث بالاسم أو معرّف الكيان`,"admin.picker.choose":`اختر مستشعرًا`,"admin.picker.no_match":`لا يوجد كيان مطابق.`,"admin.picker.narrow":`اكتب لتضييق القائمة`,"admin.picker.used_by":`مستخدم في {name}`,"admin.picker.missing":`مفقود`,"admin.picker.remove":`إزالة {name}`,"admin.picker.add":`+ إضافة`,"admin.picker.add_sensor":`+ إضافة مستشعر`,"admin.live.unavailable":`غير متاح`,"admin.error.action_required":`اختر ما يُفعل عند فصل هذا الحمل.`,"admin.error.allowed_sources_required":`اختر مصدرًا واحدًا على الأقل.`,"admin.error.band_hysteresis":`يجب أن تكون قيمة "إعادة الوصل فوق" أعلى من قيمة "الفصل تحت".`,"admin.error.band_incomplete":`أدخل القيمتين معًا أو اتركهما فارغتين.`,"admin.error.battery_exists":`للموقع بطارية بالفعل.`,"admin.error.battery_level_required":`اختر مستشعر حالة الشحن أو مستشعر الجهد.`,"admin.error.cap_required":`أدخل أقصى تيار أو أقصى قدرة.`,"admin.error.entity_in_use":`حمل آخر يدير هذا الكيان بالفعل.`,"admin.error.evidence_required":`اختر مستشعرًا واحدًا على الأقل يدل على وجود الكهرباء: مستشعر قدرة أو تيار أو جهد، أو مستشعر تشغيل/إيقاف، أو مستشعر حالة.`,"admin.error.hold_needs_switch":`الوضع المستمر يحتاج إلى مخرج من نوع مفتاح أو مدخل بوليني. اختر واحدًا منهما أو انتقل إلى وضع النبضة.`,"admin.error.house_load_entity_required":`اختر مستشعر حمل المنزل.`,"admin.error.invalid_duration":`أدخل عدد دقائق صحيحًا أكبر من 0.`,"admin.error.invalid_format":`هذه القيمة غير صالحة.`,"admin.error.invalid_position_map":`اربط كل حالة بأحد الأعضاء.`,"admin.error.invalid_state_map":`استخدم القيم connected أو running أو starting أو off فقط، في قائمة أزواج بالشكل حالة: قيمة.`,"admin.error.level_in_use":`لمستوى أولوية آخر هذه الرتبة بالفعل.`,"admin.error.member_in_other_group":`يمكن أن يكون المصدر في مجموعة واحدة فقط.`,"admin.error.members_required":`اختر مصدرين على الأقل.`,"admin.error.min_v_above_nominal":`يجب ألا يزيد أدنى جهد على الجهد الاسمي.`,"admin.error.name_required":`أدخل اسمًا.`,"admin.error.not_power_sensor":`اختر مستشعرًا يقيس القدرة بوحدة W أو kW أو MW.`,"admin.error.out_of_range":`خارج النطاق المسموح.`,"admin.error.out_of_range_between":`أدخل قيمة من {min} إلى {max}{unit}.`,"admin.error.out_of_range_min":`أدخل قيمة لا تقل عن {min}{unit}.`,"admin.error.preferred_required":`اختر المصدر المفضّل من بين الأعضاء.`,"admin.error.preset_needs_percent":`قيم الضبط المسبق بالنسبة المئوية. أدخل قيم الجهد بنفسك إذا كانت البطارية تُقاس بالفولت.`,"admin.error.rated_required":`أدخل القدرة المقنّنة، أعلى من 0 W.`,"admin.error.role_taken":`هذا المستشعر يؤدي الوظيفة نفسها التي يؤديها مستشعر آخر مختار. اختر مستشعرًا واحدًا لكل وظيفة.`,"admin.error.sensor_unusable":`لا يمكن استخدام هذا المستشعر هنا. اختر مستشعر قدرة أو تيار أو جهد، أو مستشعر تشغيل/إيقاف، أو مستشعر حالة.`,"admin.error.threshold_required":`مستشعر الجهد يحتاج إلى عتبة.`,"admin.error.tier_missing":`مستوى الأولوية هذا لم يعد موجودًا.`,"admin.error.tolerant_incomplete":`الحد المتسامح يحتاج إلى الحمل الزائد المسموح ومدة السماح به معًا.`,"admin.error.value_required":`اختر قيمة.`,"admin.error.unknown":`مشكلة: {code}`,"admin.settings.advanced":`متقدم`,"admin.settings.topic.options.house_load":`حمل المنزل`,"admin.settings.topic.options.limits":`الحدود`,"admin.settings.topic.options.choices":`الخيارات المتاحة للأشخاص`,"admin.settings.topic.options.notifications":`الإشعارات`,"admin.settings.topic.options.advanced":`متقدم`,"admin.settings.topic.tier.tier":`مستوى الأولوية`,"admin.settings.topic.tier.advanced":`متقدم`,"admin.settings.topic.load.target":`الجهاز`,"admin.settings.topic.load.action":`عند فصله`,"admin.settings.topic.load.power":`القدرة`,"admin.settings.topic.load.advanced":`متقدم`,"admin.field.options.margin_w":`هامش الأمان`,"admin.field.options.nominal_v":`جهد الشبكة`,"admin.field.options.battery_floor_pct":`الحد الأدنى للبطارية`,"admin.field.options.notify_targets":`إرسال التنبيهات إلى`,"admin.field.options.override_durations_min":`إبقاؤه مشغّلًا لمدة`,"admin.field.options.pause_durations_min":`إيقاف مؤقت لمدة`,"admin.field.options.house_load.mode":`كيف يعرف Load Shedder ذلك`,"admin.field.options.house_load.entity_id":`مستشعر طاقة المنزل`,"admin.field.options.restore_gap_s":`الفاصل بين إعادة وصل الأجهزة`,"admin.field.options.settle_s":`انتظار استقرار القراءات`,"admin.field.options.slow_sensor_warn_s":`التحذير عندما يكون المستشعر أبطأ من`,"admin.field.options.notify_rate_limit_s":`إشعار واحد كحد أقصى من كل نوع كل`,"admin.field.tier.name":`الاسم`,"admin.field.tier.allowed_sources":`تعمل على`,"admin.field.tier.preset":`الضبط المسبق`,"admin.field.tier.shed_below":`الفصل تحت`,"admin.field.tier.restore_above":`إعادة الوصل فوق`,"admin.field.tier.band_applies_on":`يُحتسب أثناء التغذية من`,"admin.field.tier.permission_entity":`فقط عند تشغيل هذا`,"admin.field.tier.surplus_min_w":`أدنى فائض شمسي`,"admin.field.tier.stale_policy":`عندما تصبح القراءات قديمة جدًا`,"admin.field.load.name":`الاسم`,"admin.field.load.entity_id":`الجهاز المراد تبديله`,"admin.field.load.tier_id":`مستوى الأولوية`,"admin.field.load.order":`ترتيب فصله ضمن مستوى الأولوية`,"admin.field.load.action":`ما يفعله Load Shedder`,"admin.field.load.power_entity":`مستشعر القدرة`,"admin.field.load.current_entity":`مستشعر التيار`,"admin.field.load.rated_w":`القدرة المقنّنة`,"admin.field.load.surge_factor":`اندفاع التشغيل`,"admin.field.load.min_on_s":`يبقى مشغّلاً على الأقل`,"admin.field.load.min_off_s":`يبقى مفصولاً على الأقل`,"admin.field.load.related_entities":`الكيانات المرتبطة`,"admin.field.load.override_allowed":`يمكن للأشخاص إبقاؤه مشغّلًا أو متوقفًا يدويًا`,"admin.field.choice.house_load_mode.none":`غير مستخدم`,"admin.field.choice.house_load_mode.measured":`مقيس بمستشعر`,"admin.field.choice.house_load_mode.derived":`مشتق من التغذية`,"admin.field.choice.house_load_mode.sum_of_loads":`مجموع الأحمال المُدارة`,"admin.field.choice.stale_policy.hold":`إبقاء الأجهزة كما هي`,"admin.field.choice.stale_policy.shed":`فصل الأجهزة`,"admin.field.choice.tier_preset.none":`بدون ضبط مسبق`,"admin.field.choice.tier_preset.conservative":`متحفظ (25 / 40)`,"admin.field.choice.tier_preset.balanced":`متوازن (35 / 50)`,"admin.field.choice.tier_preset.aggressive":`جريء (45 / 60)`,"admin.field.choice.tier_preset.custom":`مخصّص`,"admin.field.choice.shed_action.turn_off":`إيقاف`,"admin.field.choice.shed_action.set_hvac_mode":`ضبط وضع التكييف`,"admin.field.choice.shed_action.set_preset":`تطبيق الضبط المسبق`,"admin.field.choice.shed_action.set_temperature":`ضبط درجة الحرارة`,"admin.field.choice.shed_action.set_operation_mode":`ضبط وضع التشغيل`,"admin.field.choice.shed_action.set_water_temperature":`ضبط درجة حرارة الماء`,"admin.field.choice.shed_action.set_number":`ضبط الرقم`,"admin.field.choice.shed_action.set_option":`اختيار خيار`,"admin.settings.allow_battery_hint":`لا يُحتسب هذا إلا عندما يُسمح لـ{name} بالعمل على البطارية.`,"admin.settings.allow_battery":`السماح بالبطارية`,"admin.settings.action_value":`القيمة`,"admin.settings.section.options":`إعدادات الموقع`,"admin.settings.section.sources":`المصادر`,"admin.settings.section.input_groups":`مجموعات المدخل`,"admin.settings.section.tiers":`مستويات الأولوية`,"admin.settings.section.loads":`الأحمال`,"admin.settings.add_load":`+ إضافة حمل`,"admin.settings.remove":`حذف`,"admin.settings.open_in_ha":`فتح في Home Assistant`,"admin.settings.move_up":`نقل {name} إلى الأعلى`,"admin.settings.move_down":`نقل {name} إلى الأسفل`,"admin.settings.drag":`اسحب لإعادة الترتيب`,"admin.settings.moved":`نُقل {name} إلى الموضع {position}`,"admin.settings.remove_tier_title":`حذف مستوى الأولوية {name}؟ ما زالت فيه أحمال.`,"admin.settings.move_loads_to":`نقل أحماله إلى`,"admin.settings.remove_loads_too":`حذفها أيضًا`,"admin.settings.action_reset":`تغيّر الهدف، لذلك أُعيد ضبط إجراء الفصل.`,"admin.settings.remove_source_title":`حذف المصدر {name}؟ ما زال قيد الاستخدام.`,"admin.settings.take_out_of_them":`حذفه وإخراجه منها`,"admin.settings.used_by_tiers":`مسموح في مستويات الأولوية: {names}`,"admin.settings.used_by_groups":`عضو في مجموعات المدخل: {names}`,"admin.settings.remove_group_too":`حذف مجموعة مدخل {name} أيضًا، إذ سيبقى فيها مصدر واحد`,"admin.settings.new_tier":`مستوى أولوية جديد`,"admin.settings.new_load":`حمل جديد`,"admin.settings.state_map.state":`الحالة {state}`,"admin.settings.state_map.unmapped":`غير مرتبطة`,"admin.settings.state_map.title":`معنى كل حالة من حالات {name}`,"admin.settings.state_map.help":`الحالات التي تبقى «غير مرتبطة» تُعامل على أنها مجهولة.`,"admin.settings.work_out_roles":`استنتاج الأدوار`,"admin.settings.reverse_direction":`عكس الاتجاه`,"admin.settings.roles_stale":`تغيّرت المستشعرات — استنتج الأدوار مرة أخرى`,"admin.settings.role.flow":`تدفق القدرة`,"admin.settings.role.line_live":`وجود الجهد على الخط (تشغيل/إيقاف)`,"admin.settings.role.status":`الحالة`,"admin.settings.role.hint":`تلميح`,"admin.settings.role.line_voltage":`جهد الخط (يدل على أن الخط مكهرب)`,"admin.settings.role.voltage":`الجهد (للتحويل بين الواط والأمبير)`,"admin.settings.role.current":`التيار`,"admin.settings.role.soc":`حالة الشحن`,"admin.settings.role.battery_voltage":`جهد البطارية`,"admin.settings.role.battery_power":`قدرة البطارية`,"admin.settings.role.capacity":`السعة`,"admin.settings.role.solar":`القدرة الشمسية`,"admin.settings.role_short.flow":`القدرة التي يوفّرها`,"admin.settings.role_short.line_live":`يدل على أنه مكهرب`,"admin.settings.role_short.line_live_generator":`يدل على أنه يعمل`,"admin.settings.role_short.line_voltage":`يدل على أنه مكهرب`,"admin.settings.role_short.line_voltage_generator":`يدل على أنه يعمل`,"admin.settings.role_short.status":`حالته`,"admin.settings.role_short.hint":`تلميح`,"admin.settings.role_short.voltage":`الجهد`,"admin.settings.role_short.current":`التيار`,"admin.settings.role_short.soc":`الشحن`,"admin.settings.role_short.battery_voltage":`جهد البطارية`,"admin.settings.role_short.battery_power":`قدرة البطارية`,"admin.settings.role_short.capacity":`السعة`,"admin.settings.role_short.solar":`القدرة الشمسية`,"admin.settings.note.battery_voltage_dropped":`تم تجاهل مستشعر جهد البطارية لأنك اخترت مستشعر حالة الشحن.`,"admin.settings.note.cannot_tell_apart":`لا يستطيع Load Shedder التمييز بين المصدرين دون مستشعر خاص بكل منهما؛ وما دام المدخل حيًّا فإنه يفترض الحد الأضيق.`,"admin.settings.note.slow_sensor":`يُحدَّث هذا المستشعر ببطء، لذا قد يتأخر الحد الصارم في التفاعل. إذا كان العاكس يفرض الحد بنفسه، فاضبط ذلك ضمن حد القاطع؛ وإلا فاختر مستشعر تدفق أسرع.`,"admin.settings.suggest_failed":`تعذّر البحث عن هذا الهدف. اخترْه مجددًا بعد أن يصبح الكيان موجودًا.`,"admin.settings.changes_region":`تغييرات غير محفوظة`,"admin.settings.count":`{count} تغييرات`,"admin.settings.count_one":`تغيير واحد`,"admin.settings.problem_count":`{count} مشكلات`,"admin.settings.problem_count_one":`مشكلة واحدة`,"admin.settings.show":`عرض`,"admin.settings.discard":`تجاهل`,"admin.settings.save":`حفظ`,"admin.settings.saving":`جارٍ الحفظ…`,"admin.settings.conflict":`تم تغيير هذا الموقع من مكان آخر، لذا لا يمكن حفظ تعديلاتك فوقه. المتأثر:`,"admin.settings.reload":`إعادة التحميل`,"admin.settings.keep_editing":`إبقاء تعديلاتي الآن`,"admin.settings.discard_confirm":`هل تريد تجاهل جميع التغييرات غير المحفوظة؟`,"admin.settings.leave_confirm":`تبقى تغييراتك غير المحفوظة في علامة تبويب المتصفح هذه. هل تريد مغادرة الصفحة؟`,"admin.settings.remove_warning":`يؤدي الحذف إلى مسح الأجهزة والكيانات والسجل الخاصة بهذه العناصر:`,"admin.settings.earlier_problems":`في هذا الموقع مشكلات محفوظة سابقًا. أصلحها لتتمكن من الحفظ.`,"admin.settings.restore":`لديك تغييرات غير محفوظة من وقت سابق في علامة تبويب المتصفح هذه.`,"admin.settings.restore_action":`استرجاع`,"admin.settings.restore_stale":`لم تعد تغييراتك السابقة غير المحفوظة مناسبة لهذا الموقع فتم تجاهلها.`,"admin.settings.save_failed":`فشل الحفظ؛ لم يتغير شيء`,"admin.settings.not_back":`لم يعد الموقع بعد الحفظ (الحالة: {state}). تحقق منه في Home Assistant.`,"admin.settings.not_loaded":`هذا الموقع غير محمّل حاليًا. تعديلاتك محفوظة.`,"admin.settings.load_failed":`تعذّرت قراءة الموقع. جارٍ إعادة المحاولة…`,"admin.settings.reloading":`تم الحفظ. جارٍ إعادة تحميل الموقع…`,"admin.settings.loading":`جارٍ تحميل الموقع…`,"admin.settings.entry_state.loaded":`محمّل`,"admin.settings.entry_state.setup_in_progress":`قيد الإعداد`,"admin.settings.entry_state.setup_error":`فشل الإعداد`,"admin.settings.entry_state.setup_retry":`بانتظار إعادة محاولة الإعداد`,"admin.settings.entry_state.not_loaded":`غير محمّل`,"admin.settings.entry_state.failed_unload":`فشل التفريغ`,"admin.settings.entry_state.migration_error":`فشل الترحيل`,"admin.settings.entry_state.unload_in_progress":`قيد التفريغ`,"admin.settings.topic.source.sensors":`الاسم والمستشعرات`,"admin.settings.topic.source.limit":`حد القاطع`,"admin.settings.topic.source.generator":`التحكم بالمولّد`,"admin.settings.topic.source.advanced":`متقدم`,"admin.settings.sub.how_it_starts":`كيف يبدأ التشغيل`,"admin.settings.sub.when_to_run":`متى يعمل`,"admin.settings.more.limits":`إعدادات حد إضافية`,"admin.settings.more.quiet":`ساعات الهدوء`,"admin.settings.more.runtimes":`مدد التشغيل وفحوص الأعطال`,"admin.settings.more.input_sensors":`مستشعرا المدخل والوضع`,"admin.settings.gate.generator":`يشغّل Load Shedder المولّد ويوقفه`,"admin.settings.gate.generator_off":`متوقف: أنت من يشغّل المولّد. فعّل الخيار لاختيار المفتاح الذي يبدأ التشغيل ومتى.`,"admin.placeholder.no_limit":`بلا حد`,"admin.help.source.group":`اختر المصدر الآخر إذا كان كلاهما يصل إلى المنزل عبر مدخل العاكس نفسه.`,"admin.help.source.sensors_grid":`يقرأ Load Shedder هذه المستشعرات ليعرف هل الشبكة متصلة وكم تمدّ به.`,"admin.help.input_group.members":`مصادر تصل إلى المنزل عبر مدخل العاكس الواحد هذا.`,"admin.help.input_group.mode":`تلقائي: مفتاح تحويل يختار المصدر بنفسه.`,"admin.help.input_group.preferred":`المصدر الذي يختاره المفتاح عند توفر المصدرين.`,"admin.help.source.sensors_generator":`يقرأ Load Shedder هذه المستشعرات ليعرف هل المولّد قيد التشغيل وكم يمدّ به.`,"admin.help.source.sensors_solar":`يستخدم Load Shedder الطاقة الشمسية لإبقاء الأجهزة موصولة عند وجود فائض.`,"admin.help.source.advanced":`ضبط تدفق الطاقة وتوفّر الخط والجهد، ومعنى كل حالة من حالات مستشعر الحالة.`,"admin.help.source.cap.target_pct":`يبدأ Load Shedder بفصل الأجهزة عند تجاوز {pct} % من القاطع: {amps} أمبير هنا.`,"admin.help.source.cap.inverter_limit_entity":`مستشعر يذكر التيار الذي يسمح به العاكس من هذا المصدر.`,"admin.help.source.cap.profile":`بعض القواطع تتحمل حملاً زائداً صغيراً لبعض الوقت. عندها ينتظر Load Shedder قبل فصل الأجهزة.`,"admin.help.source.generator.output_mode":`مستمر: يبقى المفتاح موصولاً ما دام المولّد مطلوباً. نبضة: ضغطة قصيرة تبدأ التشغيل وأخرى توقفه.`,"admin.help.source.generator.warmup_s":`ينتظر Load Shedder هذه المدة بعد بدء التشغيل قبل أن يعتمد على قدرته.`,"admin.help.source.generator.household_may_start":`يعرض زرّي التشغيل والإيقاف لهذا المولّد في لوحة أفراد المنزل.`,"admin.help.source.voltage.min_v":`دون هذا الجهد يُعدّ الخط غير متصل.`,"admin.settings.topic.input_group.members":`الاسم والمصادر`,"admin.settings.topic.input_group.mode":`كيف يتحوّل المدخل`,"admin.field.source.name":`الاسم`,"admin.field.source.sensors":`المستشعرات`,"admin.field.source.group":`يشارك مدخل العاكس مع`,"admin.field.source.cap.max_current_a":`حجم القاطع`,"admin.field.source.cap.max_power_w":`أقصى قدرة`,"admin.field.source.cap.target_pct":`البقاء دون`,"admin.field.source.cap.profile":`عند تجاوز الحد`,"admin.field.source.cap.tolerant_over_pct":`الحمل الزائد المسموح`,"admin.field.source.cap.tolerant_duration_s":`لمدة تصل إلى`,"admin.field.source.cap.inverter_enforced":`العاكس يحدّ ما يسحبه من هذا المصدر`,"admin.field.source.cap.inverter_limit_entity":`حد العاكس لهذا المصدر (اختياري)`,"admin.field.source.generator.output_entity":`مفتاح التشغيل`,"admin.field.source.generator.output_mode":`طريقة عمل المفتاح`,"admin.field.source.generator.starting":`مستشعر بدء التشغيل`,"admin.field.source.generator.starting.state_map":`حالات مستشعر بدء التشغيل`,"admin.field.source.generator.warmup_s":`فترة الإحماء`,"admin.field.source.generator.start_soc_below":`التشغيل عند هبوط البطارية عن`,"admin.field.source.generator.start_load_above_w":`التشغيل عند ارتفاع حمل المنزل عن`,"admin.field.source.generator.start_permission_entity":`إذن التشغيل`,"admin.field.source.generator.stop_soc_above":`الإيقاف عند ارتفاع البطارية عن`,"admin.field.source.generator.stop_load_below_w":`الإيقاف عند هبوط حمل المنزل عن`,"admin.field.source.generator.stop_when_source_available":`الإيقاف عند عودة هذا المصدر`,"admin.field.source.generator.quiet_start":`ساعات الهدوء من`,"admin.field.source.generator.quiet_end":`ساعات الهدوء حتى`,"admin.field.source.generator.quiet_start_soc_below":`ساعات الهدوء: التشغيل عند هبوط البطارية عن`,"admin.field.source.generator.quiet_start_load_above_w":`ساعات الهدوء: التشغيل عند ارتفاع حمل المنزل عن`,"admin.field.source.generator.min_run_s":`أقل مدة تشغيل`,"admin.field.source.generator.max_run_s":`أقصى مدة تشغيل`,"admin.field.source.generator.cooldown_s":`مدة التبريد`,"admin.field.source.generator.rest_s":`الراحة`,"admin.field.source.generator.fail_start_s":`فشل التشغيل بعد`,"admin.field.source.generator.fail_stop_s":`فشل الإيقاف بعد`,"admin.field.source.generator.household_may_start":`يُسمح لأفراد المنزل بتشغيله`,"admin.field.source.flow.threshold":`عتبة تدفق القدرة`,"admin.field.source.flow.sign":`اتجاه تدفق القدرة`,"admin.field.source.flow.max_age_s":`أقصى عمر لقراءة التدفق`,"admin.field.source.evidence:line_live.threshold":`عتبة وجود الخط`,"admin.field.source.evidence:line_live.on_states":`حالات وجود الخط`,"admin.field.source.evidence:line_live.max_age_s":`أقصى عمر لقراءة الخط`,"admin.field.source.evidence:hint.entity_id":`مستشعر التلميح`,"admin.field.source.evidence:status.state_map":`حالات مستشعر الحالة`,"admin.field.source.evidence:hint.state_map":`حالات مستشعر التلميح`,"admin.field.source.voltage.nominal_v":`الجهد الاسمي`,"admin.field.source.voltage.min_v":`أدنى جهد`,"admin.field.source.voltage.pf_estimate":`معامل القدرة`,"admin.field.source.battery.power_sign":`اتجاه القدرة`,"admin.field.source.battery.capacity_kwh":`السعة`,"admin.field.source.battery.inverter_output_entity":`مستشعر قدرة الخرج (اختياري)`,"admin.field.input_group.name":`الاسم`,"admin.field.input_group.members":`المصادر`,"admin.field.input_group.add_source":`+ إضافة مصدر`,"admin.field.input_group.mode":`كيف يتحوّل المدخل`,"admin.field.input_group.input_present.entity_id":`مستشعر المدخل`,"admin.field.input_group.input_present.threshold":`العتبة`,"admin.field.input_group.input_present.on_states":`حالات التشغيل`,"admin.field.input_group.input_present.max_age_s":`أقصى عمر للقراءة`,"admin.field.input_group.preferred":`المصدر المفضّل`,"admin.field.input_group.position.entity_id":`مستشعر الوضع`,"admin.field.choice.cap_profile.strict":`التصرف فوراً`,"admin.field.choice.cap_profile.tolerant":`السماح بحمل زائد قصير`,"admin.field.choice.output_mode.hold":`مستمر`,"admin.field.choice.output_mode.pulse":`نبضة`,"admin.field.choice.sign.normal":`عادي`,"admin.field.choice.sign.reversed":`معكوس`,"admin.field.choice.group_mode.manual":`يدوي`,"admin.field.choice.group_mode.ats":`تحويل تلقائي`,"admin.field.choice.status_value.connected":`متصل`,"admin.field.choice.status_value.running":`يعمل`,"admin.field.choice.status_value.starting":`يبدأ`,"admin.field.choice.status_value.off":`متوقف`,"admin.settings.add_source":`+ إضافة مصدر طاقة`,"admin.settings.source_kind":`ما نوع مصدر الطاقة؟`,"admin.field.choice.source_kind.grid":`الشبكة`,"admin.field.choice.source_kind.generator":`المولّد`,"admin.field.choice.source_kind.battery":`البطارية`,"admin.field.choice.source_kind.solar":`الطاقة الشمسية`,"admin.settings.breaker_size":`سعة القاطع`,"admin.settings.sensors_help":`مملوءة مسبقًا بالمستشعرات التي يبدو أنها تخص هذا المصدر. يستنتج Load Shedder ما يدل عليه كل مستشعر.`,"admin.settings.breaker_help":`بقية إعدادات الحد في صفحة المصدر نفسه بعد إضافته.`,"admin.settings.generator_later":`يمكنك تفعيل هذا الآن أو لاحقًا من صفحته.`,"admin.settings.shares_input_with":`يشارك مدخل العاكس مع`,"admin.settings.shares_none":`لا يشارك`,"admin.settings.input_sensor":`مستشعر يبيّن أن المدخل المشترك موصول`,"admin.settings.position_map":`أي مصدر موصول في كل حالة`,"admin.settings.use_map":`استخدام هذه الخريطة`,"admin.settings.working":`جارٍ استنتاج الأدوار…`,"admin.settings.add_to_changes":`إضافة إلى التغييرات`,"admin.settings.new_source":`مصدر طاقة جديد`,"admin.settings.new_group":`مجموعة مدخل جديدة`,"admin.error.infer_failed":`تعذّر على Load Shedder استنتاج ذلك. حاول مرة أخرى.`,"admin.error.other_source_edited":`في {name} تعديلات غير محفوظة. احفظها أو تراجع عنها أولًا.`,"admin.settings.add_group":`+ إضافة مجموعة مدخل`,"admin.settings.shared.none":`لا يشارك مدخلاً`,"admin.settings.shared.join":`الانضمام إلى {name}`,"admin.settings.shared.form":`المشاركة مع {name}`,"admin.settings.group_must_go":`مغادرة المجموعة تترك فيها مصدراً واحداً، لذا تُحذف المجموعة أيضاً.`,"admin.settings.remove_group":`حذف المجموعة`,"admin.settings.position_sensor":`مستشعر يبيّن أي مصدر موصول`,"admin.setup.title":`إكمال الإعداد`,"admin.setup.count":`· تم {done} من {total}`,"admin.setup.step_sources":`إضافة مصادر الطاقة`,"admin.setup.step_problems":`معالجة المشاكل`,"admin.setup.step_tiers":`إنشاء مستويات الأولوية`,"admin.setup.step_loads":`إضافة الأحمال`,"admin.setup.step_monitor":`إيقاف وضع المراقبة فقط`,"admin.setup.about_sources":`من أين يحصل المنزل على الطاقة`,"admin.setup.about_tiers":`مجموعات تُفصل معًا`,"admin.setup.about_loads":`الأجهزة التي يتحكم بها Load Shedder`,"admin.setup.about_monitor":`السماح لـ Load Shedder بفصل الأجهزة`,"admin.setup.sources_count":`المصادر: {n}`,"admin.setup.fix":`إصلاح`,"admin.setup.fix_item":`إصلاح {name}`,"admin.setup.start":`ابدأ`,"admin.setup.turn_off":`إيقاف`,"admin.power.title":`القدرة الآن`,"admin.power.w":`{value} واط`,"admin.power.kw":`{value} ك.واط`,"admin.power.v":`{value} فولت`,"admin.power.unknown":`تعذّر معرفة المصدر الذي يغذّي المنزل`,"admin.power.a":`{value} أمبير`,"admin.power.of.grid":`{used} من حد الشبكة البالغ {size}`,"admin.power.of.generator":`{used} من حد المولّد البالغ {size}`,"admin.power.of.inverter":`{used} من حد العاكس البالغ {size}`,"admin.power.mark":`يبدأ فصل الأجهزة عند {target}`,"admin.power.over":`تجاوز الحد · يبدأ فصل الأجهزة عند {target}`,"admin.power.limit_fallback":`{sensor} لا يقرأ. يُستخدم {size} الذي أدخلته.`,"admin.power.limit_none":`لا يوجد حد للعاكس: لا يستطيع Load Shedder حماية العاكس من الحمل الزائد.`,"admin.power.limit_unknown":`حد العاكس غير معروف: {sensor} لا يقرأ. لا يستطيع Load Shedder حماية العاكس إلى أن يقرأ.`,"admin.power.open":`فتح`,"admin.shedding.title":`الفصل`,"admin.shedding.none":`لا شيء مفصول`,"admin.shedding.switched_off":`أجهزة مفصولة: {n}`,"admin.shedding.monitor_only":`المراقبة فقط`,"admin.status.monitor_only":`المراقبة فقط`,"admin.setup.start_step":`ابدأ: {step}`,"admin.setup.turn_off_monitor":`إيقاف وضع المراقبة فقط`,"admin.source.cant_tell":`لا يمكن معرفة ذلك: لا يوجد مستشعر يُظهره`,"admin.source.not_live":`غير متاح الآن`,"admin.source.live":`متاح الآن`,"admin.source.problem":`مشكلة`,"admin.battery.percent":`{soc} %`,"admin.generator.start":`تشغيل`,"admin.generator.stop":`إيقاف`,"admin.generator.start_named":`تشغيل {name}`,"admin.generator.stop_named":`إيقاف {name}`,"admin.action.clear_failed_start_named":`مسح فشل التشغيل: {name}`,"admin.action.clear_lockout_named":`مسح القفل: {name}`,"admin.load.back_in":`يعود خلال نحو {eta}`,"admin.load.why":`لماذا`,"admin.tiers.title":`مستويات الأولوية والأحمال`,"admin.tiers.create":`إنشاء مستوى أولوية`,"admin.details.title":`التفاصيل`,"admin.details.subtitle":`كيف قرّر Load Shedder`,"admin.details.supply_value":`{source}: {evidence}`,"admin.details.also_possible":`ممكن أيضًا`,"admin.details.none":`لا شيء`,"admin.details.room":`القدرة المتاحة في {name}`,"admin.details.room_left":`المتبقي {room}`,"admin.details.room_target":`المتبقي {room} قبل هدف {target}`,"admin.details.battery":`البطارية`,"admin.details.readings":`تحديث القراءات`,"admin.details.every_min":`كل {n} دقيقة تقريبًا`,"admin.details.every_s":`كل {n} ثانية تقريبًا`,"admin.details.limit":`الحد الفعّال: {value}`,"admin.supply.removed":`جهاز أو مصدر محذوف`,"admin.details.room_over":`تجاوز بمقدار {room}`,"admin.details.room_over_target":`تجاوز بمقدار {room} فوق الهدف {target}`,"admin.row.sensors.zero":`لا مستشعرات`,"admin.row.sensors.one":`مستشعر واحد`,"admin.row.sensors.two":`مستشعران`,"admin.row.sensors.few":`{count} مستشعرات`,"admin.row.sensors.many":`{count} مستشعرًا`,"admin.row.sensors.other":`{count} مستشعر`,"admin.row.devices.zero":`لا أجهزة`,"admin.row.devices.one":`جهاز واحد`,"admin.row.devices.two":`جهازان`,"admin.row.devices.few":`{count} أجهزة`,"admin.row.devices.many":`{count} جهازًا`,"admin.row.devices.other":`{count} جهاز`,"admin.row.band":`يُفصل تحت {shed} {unit} من البطارية، ويُعاد الوصل فوق {restore} {unit}`,"admin.row.runs_on":`يعمل على {names}`,"admin.row.no_sources":`لا مصادر بعد`,"admin.row.no_device":`لم يُختر جهاز بعد`,"admin.sources.title":`مصادر الطاقة`,"admin.sources.groups_line":`المصادر التي تصل إلى المنزل عبر مدخل العاكس نفسه.`,"admin.sources.empty.title":`لا مصادر طاقة بعد`,"admin.sources.empty.text":`أضف الشبكة أو المولّد أو البطارية أو الطاقة الشمسية ليعرف Load Shedder ما الذي يغذّي المنزل.`,"admin.sources.problem":`{name}:`,"admin.row.changed":`معدّل`,"admin.row.will_be_removed":`سيُحذف`,"admin.row.problems.zero":`لا مشكلات`,"admin.row.problems.one":`مشكلة`,"admin.row.problems.two":`مشكلتان`,"admin.row.problems.few":`{count} مشكلات`,"admin.row.problems.many":`{count} مشكلة`,"admin.row.problems.other":`{count} مشكلة`,"admin.row.undo":`تراجع`,"admin.tiers.empty.title":`لا مستويات أولوية بعد`,"admin.tiers.empty.text":`مستوى الأولوية مجموعة أجهزة يفصلها Load Shedder معًا. أنشئ مستوى للبدء.`,"admin.tiers.add":`+ إنشاء مستوى أولوية`,"admin.loads.empty.title":`لا أحمال بعد`,"admin.loads.empty.text":`أضف الأجهزة التي يجوز لـ Load Shedder فصلها.`,"admin.loads.no_tier.title":`أنشئ مستوى أولوية أولًا`,"admin.loads.no_tier.text":`كل حمل ينتمي إلى مستوى أولوية، والمستوى هو الذي يحدّد متى يُفصل.`,"admin.loads.go_tiers":`الانتقال إلى مستويات الأولوية`,"admin.item.menu_label":`مزيد من الإجراءات لـ {name}`,"admin.item.revert.source":`التراجع عن تعديلات هذا المصدر`,"admin.item.revert.tier":`التراجع عن تعديلات مستوى الأولوية هذا`,"admin.item.revert.load":`التراجع عن تعديلات هذا الحمل`,"admin.item.revert.input_group":`التراجع عن تعديلات مجموعة المدخل هذه`,"admin.settings.topic.source.inverter":`العاكس`,"admin.help.source.battery.advanced":`السعة واتجاه القدرة.`,"admin.help.source.battery.inverter_limit":`أقصى قدرة يستطيع العاكس تزويدها دفعة واحدة. يفصل Load Shedder الأجهزة قبل أن يتجاوز المنزل هذا الحد أثناء العمل على البطارية.`,"admin.help.source.battery.inverter_output":`بدونه يستخدم Load Shedder قدرة المنزل.`,"admin.field.source.battery.inverter_max_output":`أقصى خرج`,"admin.inverter.no_limit":`لا يوجد حد للعاكس: لا يستطيع Load Shedder حماية العاكس من الحمل الزائد.`,"admin.inverter.mode_number":`إدخال رقم`,"admin.inverter.mode_sensor":`استخدام مستشعر`,"admin.inverter.found":`وُجد في Home Assistant: {name} · {value}`,"admin.inverter.use_it":`استخدمه`,"admin.inverter.use_it_named":`استخدام {name}`,"admin.setup.recommended":`موصى به: حدد أقصى خرج للعاكس`,"admin.setup.recommended_about":`ليتمكن Load Shedder من حمايته أثناء العمل على البطارية`,"admin.setup.set_it":`تحديده`,"admin.setup.set_it_about":`حدد أقصى خرج للعاكس`,"admin.power.recommended":`حدد أقصى خرج للعاكس ليتمكن Load Shedder من حمايته.`,"admin.now.title":`الآن`,"admin.now.keep":`إبقاؤه`,"admin.now.on_for":`مشغّل لمدة {duration}`,"admin.now.off":`متوقف`,"admin.now.keep_help":`يسري فورًا. ليس جزءًا من تغييراتك غير المحفوظة. الوضع التلقائي يترك القرار لـ Load Shedder من جديد.`,"admin.now.not_allowed":`لا يمكن للمستخدمين إبقاء هذا الجهاز مشغّلًا أو متوقفًا يدويًا. فعّل ذلك ضمن خيارات متقدمة.`,"admin.now.save_to_apply":`احفظ لتطبيق تغييرك على هذا.`,"admin.now.locked_help":`يتركه Load Shedder وشأنه إلى أن تمسح القفل.`,"admin.now.until":`حتى {time}`,"admin.now.keep_unavailable":`إبقاء الجهاز مشغّلًا أو متوقفًا غير متاح حاليًا.`,"admin.field.tier.position":`الفصل`,"admin.settings.topic.tier.band":`البطارية`,"admin.settings.topic.tier.devices":`الأجهزة في هذا المستوى`,"admin.help.tier.position":`غيّر الترتيب من صفحة مستويات الأولوية.`,"admin.help.tier.allowed_sources":`يمكن لأجهزته أن تبقى قيد التشغيل ما دام أحد هذه المصادر يغذّي المنزل. اختر واحدًا على الأقل.`,"admin.help.tier.preset":`{list}، أو قيمك الخاصة.`,"admin.help.tier.advanced":`الاشتراط بمفتاح مشغّل، وأدنى فائض شمسي، وما يُفعل عندما تصبح القراءات قديمة جدًا.`,"admin.settings.more.battery":`مزيد من إعدادات البطارية`,"admin.tier.position.first":`أولًا، قبل {names}`,"admin.tier.position.last":`أخيرًا، بعد {names}`,"admin.tier.position.middle":`بعد {before}، قبل {after}`,"admin.tier.position.only":`مستوى الأولوية الوحيد`,"admin.settings.topic.load.now":`الآن`,"admin.help.load.entity_id":`يمكن أن ينتمي جهاز واحد إلى حِمل واحد فقط.`,"admin.help.load.order":`تُفصل الأرقام الأصغر أولاً. اتركه فارغاً لوضعه في الآخر.`,"admin.help.load.action":`تأتي الخيارات من الجهاز: إيقافه، أو تغيير إعداد يستهلك قدرة أقل.`,"admin.help.load.power_entity":`يقرأ Load Shedder كم يستهلك الآن.`,"admin.help.load.rated_w":`القدرة المعتادة أثناء التشغيل. تُستخدم كحجمه عند عدم وجود قراءة.`,"admin.help.load.surge_factor":`كم مرة يسحب قدرته المقنّنة عند البدء: 3 للضاغط، 1 للسخّان.`,"admin.help.load.min_times":`يحمي الضواغط.`,"admin.help.load.override_allowed":`يعرض خيارات «إبقاؤه» لهذا الجهاز.`,"admin.help.load.advanced":`اندفاع التشغيل، والحد الأدنى لمدتي التشغيل والفصل، والكيانات المرتبطة، وما إذا كان يمكن للأشخاص إبقاؤه مشغّلًا أو متوقفًا يدويًا.`,"admin.picker.add_entity":`+ إضافة كيان`,"admin.field.load.action_value.set_temperature":`درجة الحرارة`,"admin.field.load.action_value.set_water_temperature":`درجة حرارة الماء`,"admin.field.load.action_value.set_hvac_mode":`وضع التكييف`,"admin.field.load.action_value.set_preset":`الإعداد المسبق`,"admin.field.load.action_value.set_operation_mode":`وضع التشغيل`,"admin.field.load.action_value.set_number":`الرقم`,"admin.field.load.action_value.set_option":`الخيار`,"admin.help.options.margin_w":`يبقى حرًا أسفل كل حد.`,"admin.help.options.battery_floor_pct":`تُفصل الأجهزة قبل أن تنخفض البطارية عن هذا الحد.`,"admin.help.options.nominal_v":`يُستخدم لتحويل الأمبير إلى واط.`,"admin.help.options.house_load.mode":`خيارات أخرى: محسوب من التغذية، أو مجموع الأجهزة المُدارة.`,"admin.help.options.override_durations_min":`تُعرض عندما يُبقي أحدهم جهازًا مشغّلًا يدويًا.`,"admin.help.options.pause_durations_min":`تُعرض عندما يوقف أحدهم الفصل مؤقتًا من لوحة المنزل.`,"admin.help.options.advanced":`التوقيت: الفاصل بين إعادة وصل الأجهزة، ومدة استقرار القراءات، ومتى يُعدّ المستشعر بطيئًا.`,"admin.menu.import":`استيراد الإعدادات`,"admin.menu.import_dirty":`احفظ تغييراتك أو تجاهلها أولًا`,"admin.import.title":`استيراد الإعدادات`,"admin.import.choose.title":`اختيار ملف`,"admin.import.choose.intro":`يستبدل مصادر {site} ومجموعات المدخل ومستويات الأولوية والأحمال وإعدادات الموقع بما في ملف مُصدَّر من Load Shedder. سترى ما سيتغيّر قبل استبدال أي شيء.`,"admin.import.choose.button":`اختيار ملف`,"admin.import.choose.hint":`ملف ‎.json‎ من «تصدير الإعدادات»`,"admin.import.choose.export_line":`للاحتفاظ بنسخة من الإعدادات الحالية، صدّرها أولًا.`,"admin.import.preview.title":`ما الذي سيتغيّر`,"admin.import.another":`اختيار ملف آخر`,"admin.import.group.added":`أُضيف`,"admin.import.group.changed":`تغيّر`,"admin.import.group.removed":`أُزيل`,"admin.import.group.options":`إعدادات الموقع`,"admin.import.kind.source":`مصدر طاقة`,"admin.import.kind.input_group":`مجموعة مدخل`,"admin.import.kind.tier":`مستوى`,"admin.import.kind.load":`حِمل`,"admin.import.other_settings":`إعدادات أخرى`,"admin.import.other_items":`عنصر في الملف`,"admin.import.remove_warning":`إزالة عنصر تحذف جهازه وسجلّ كياناته في Home Assistant.`,"admin.import.note":`العناصر التي لا يغيّرها الملف غير مذكورة. «المراقبة فقط» لا تُؤخذ من الملف أبدًا: يحتفظ الموقع بإعداده الحالي.`,"admin.import.cancel":`إلغاء`,"admin.import.replace":`استبدال إعدادات هذا الموقع`,"admin.import.error.heading":`لا يمكن استيراد هذا الملف`,"admin.import.error.unknown_entities":`هذه الكيانات غير موجودة في Home Assistant: {entities}`,"admin.import.error.id_clash":`بعض عناصره تنتمي بالفعل إلى موقع آخر، {site}: {names}`,"admin.import.error.retyped":`لبعض العناصر في الملف نوع مختلف هنا: {names}`,"admin.import.error.problems.zero":`في الملف {count} مشكلة`,"admin.import.error.problems.one":`في الملف مشكلة واحدة`,"admin.import.error.problems.two":`في الملف مشكلتان`,"admin.import.error.problems.few":`في الملف {count} مشكلات`,"admin.import.error.problems.many":`في الملف {count} مشكلةً`,"admin.import.error.problems.other":`في الملف {count} مشكلة`,"admin.import.error.fix_hint":`أصلحها في الموقع الذي جاء منه الملف ثم صدّره من جديد.`,"admin.import.error.nothing_changed":`لم يتغيّر أي شيء.`,"admin.import.error.not_a_file":`هذا ليس ملف إعدادات من Load Shedder.`,"admin.import.error.newer_version":`هذا الملف من إصدار أحدث من Load Shedder. حدّث Load Shedder أولًا.`,"admin.import.error.failed":`تعذّر فحص الملف: {message}`,"admin.import.confirm.title":`استبدال إعدادات {site}؟`,"admin.import.confirm.body":`{added}، و{changed}، و{removed}.`,"admin.import.confirm.added.zero":`لا عناصر مُضافة`,"admin.import.confirm.added.one":`إضافة عنصر واحد`,"admin.import.confirm.added.two":`إضافة عنصرين`,"admin.import.confirm.added.few":`إضافة {count} عناصر`,"admin.import.confirm.added.many":`إضافة {count} عنصرًا`,"admin.import.confirm.added.other":`إضافة {count} عنصر`,"admin.import.confirm.removed_names.zero":`{names}: يُحذف الجهاز والسجلّ.`,"admin.import.confirm.removed_names.one":`يُحذف جهاز {names} وسجلّه.`,"admin.import.confirm.removed_names.two":`{names}: يُحذف جهازاهما وسجلّهما.`,"admin.import.confirm.removed_names.few":`{names}: تُحذف أجهزتها وسجلّاتها.`,"admin.import.confirm.removed_names.many":`{names}: تُحذف أجهزتها وسجلّاتها.`,"admin.import.confirm.removed_names.other":`{names}: تُحذف أجهزتها وسجلّاتها.`,"admin.import.confirm.undone":`لا يمكن التراجع عن ذلك.`,"admin.import.confirm.replace":`استبدال`,"admin.import.conflict":`تغيّرت إعدادات {site} منذ هذه المعاينة. لم يُستبدل أي شيء.`,"admin.import.preview_again":`معاينة من جديد`,"admin.import.error.replace_failed":`تعذّر استبدال الإعدادات: {message}`,"admin.import.done":`تم استيراد الإعدادات`,"admin.import.confirm.changed.zero":`لا تغييرات`,"admin.import.confirm.changed.one":`تغيير واحد`,"admin.import.confirm.changed.two":`تغييران`,"admin.import.confirm.changed.few":`{count} تغييرات`,"admin.import.confirm.changed.many":`{count} تغييرًا`,"admin.import.confirm.changed.other":`{count} تغيير`,"admin.import.confirm.removed.zero":`لا إزالات`,"admin.import.confirm.removed.one":`إزالة واحدة`,"admin.import.confirm.removed.two":`إزالتان`,"admin.import.confirm.removed.few":`{count} إزالات`,"admin.import.confirm.removed.many":`{count} إزالةً`,"admin.import.confirm.removed.other":`{count} إزالة`,"admin.import.error.lost":`انقطع الاتصال قبل أن يردّ Home Assistant. ربما تم استبدال الإعدادات.`},fr:{"common.not_set_up":`Load Shedder n'est pas configuré`,"common.site_missing":`Le site choisi est introuvable`,"common.several_sites":`Plusieurs sites trouvés. Le premier est affiché ; choisissez-en un dans les réglages de la carte.`,"common.showing_site":`Affichage : {name}.`,"common.error":`L'action a échoué : {message}`,"common.error_generic":`L'action a échoué`,"duration.min":`{n} min`,"duration.hour":`{n} h`,"duration.hour_min":`{h} h {m} min`,"supply.title":`Alimentation`,"supply.runtime":`il reste environ {hours}`,"supply.runtime_none":`il reste moins d'une minute`,"supply.monitor_only":`Observation seule : aucune charge n'est délestée`,"shedding.title":`Délestage`,"shedding.mode":`Mode de délestage`,"shedding.on":`Activé`,"shedding.off":`Désactivé`,"shedding.off_for":`Désactivé {duration}`,"shedding.tiers_off":`Paliers délestés : {n}`,"shedding.status_supply":`Sur {supply}`,"shedding.supply_unknown":`Alimentation indisponible`,"shedding.limit_pct":`{pct} % de la limite`,"shedding.limit_unknown":`Limite inconnue`,"shedding.limit_missing_battery":`La limite de la batterie est inconnue`,"shedding.meter_name":`Charge de l'alimentation`,"shedding.paused_until":`En pause jusqu'à {time}`,"shedding.paused_open":`En pause jusqu'à la réactivation`,"shedding.paused":`En pause`,"shedding.pause_unavailable":`La pause n'est pas disponible pour le moment`,"tiers.title":`Paliers`,"tiers.level":`Palier {level}`,"tiers.state.on":`Alimenté`,"tiers.state.switched_off":`Délesté`,"tiers.state.overload_only":`Seulement en cas de surcharge`,"tiers.state.unknown":`Inconnu`,"tiers.back":`Rétabli dans environ {eta}`,"tiers.order":`· délestés à partir du palier {level}`,"tiers.turned_off_by":`Désactivé par {name} à {time}`,"tiers.turned_off_at":`Désactivé à {time}`,"tiers.devices":`Charges de {name}`,"tiers.switch":`Délester si batterie faible : {name}`,"tiers.refuses":`Restent délestées si nécessaire : {names}`,"tiers.empty_heading":`Load Shedder n'est pas encore configuré`,"tiers.empty_text":`Demandez à la personne qui gère Home Assistant de le configurer.`,"tiers.empty_text_admin":`Ajoutez vos sources d'alimentation, paliers et charges dans le panneau d'administration.`,"tiers.open_admin":`Ouvrir le panneau d'administration`,"state.on":`Allumée`,"state.shed":`Délestée`,"state.restoring":`Rétablissement`,"state.override":`Forçage`,"state.locked_out":`Verrouillée`,"state.unmanaged":`Non gérée`,"state.undetermined":`Indéterminée`,"state.unavailable":`Indisponible`,"load.turn_on_now":`Allumer maintenant`,"load.turn_on_now_named":`Allumer maintenant · {duration}, {name}`,"load.requested":`Demandé…`,"load.state_kept_on":`Maintenue`,"load.state_kept_off":`Maintenue coupée`,"load.cancel":`Annuler`,"load.cancel_named":`Annuler : {name} repasse en automatique`,"load.kept_on_until":`Maintenue jusqu'à {time}`,"load.override_unavailable":`Forçage indisponible`,"override.automatic":`Automatique`,"override.keep_on":`Garder allumée {duration}`,"override.keep_off":`Garder éteinte`,"generator.start":`Démarrer le groupe électrogène`,"generator.stop":`Arrêter le groupe électrogène`,"generator.state.idle":`À l'arrêt`,"generator.state.start_requested":`Démarrage demandé`,"generator.state.starting":`Démarrage`,"generator.state.running":`En marche`,"generator.state.cooldown":`Refroidissement`,"generator.state.failed":`En échec`,"generator.state.unavailable":`Indisponible`,"banner.connection_lost":`Connexion perdue`,"banner.reload_needed":`L'intégration a été mise à jour. Rechargez cette page.`,"banner.reload":`Recharger`,"panel.site":`Site`,"panel.admin":`Administration`,"panel.title_site":`Load Shedder · {site}`,"panel.menu":`Menu`,"panel.connecting":`Connexion aux mises à jour en direct…`,"card.site":`Site`,"card.title":`Titre`,"card.show_generators":`Afficher les groupes électrogènes`,"card.show_pause":`Afficher la commande de pause`,"card.show_tiers":`Afficher les paliers`,"admin.site":`Site`,"admin.sites_empty":`Aucun site configuré`,"admin.not_admin":`Ce panneau est réservé aux administrateurs`,"admin.title":`Load Shedder`,"admin.nav.overview":`Vue d'ensemble`,"admin.nav.activity":`Activité`,"admin.nav.back":`Retour`,"admin.nav.set_up":`À configurer`,"admin.section.sources.intro":`D'où la maison tire son énergie, et les entrées que les sources partagent.`,"admin.section.tiers.intro":`Groupes d'appareils délestés ensemble, dans l'ordre.`,"admin.section.loads.intro":`Les appareils que Load Shedder déleste, par palier.`,"admin.section.options.intro":`Paramètres de l'ensemble du site.`,"admin.menu.more":`Plus d'actions`,"admin.menu.export":`Exporter les paramètres`,"admin.menu.release_all":`Rétablir tous les appareils délestés`,"admin.check.supply":`Alimentation`,"admin.check.tier":`Palier de priorité`,"admin.check.guard":`Protection contre la surcharge`,"admin.check.restore":`Rétablissement`,"admin.check.lockout":`Verrouillage`,"admin.check.override":`Forçage`,"admin.check.release":`Levée du délestage`,"admin.check.monitor_only":`Observation seule`,"admin.result.ok":`OK`,"admin.result.blocks":`Bloque`,"admin.result.info":`Remarque`,"admin.why.title":`Pourquoi maintenant`,"admin.why.eta":`Prévu {time}`,"admin.source.title":`Sources`,"admin.source.starting":`Démarrage`,"admin.action.release_all":`Rétablir tout`,"admin.action.cancel_release":`Annuler le rétablissement`,"admin.action.monitor_only_on":`Activer l'observation seule`,"admin.action.monitor_only_off":`Désactiver l'observation seule`,"admin.action.clear_lockout":`Lever le verrouillage`,"admin.action.clear_failed_start":`Effacer l'échec de démarrage`,"admin.action.confirm":`Confirmer`,"admin.action.cancel":`Annuler`,"admin.confirm.release_all":`Rétablir toutes les charges délestées ? Elles sont rétablies l'une après l'autre et l'alimentation peut être en surcharge.`,"admin.confirm.monitor_only_on":`Activer l'observation seule ? Rien n'est commuté tant que vous ne la désactivez pas.`,"admin.confirm.monitor_only_off":`Désactiver l'observation seule ? Les charges sont de nouveau commutées.`,"admin.banner.removed":`Ce site a été supprimé. Choisissez un autre site.`,"admin.banner.site_not_loaded":`Le site demandé n'est pas chargé. Le premier site est affiché à la place.`,"admin.banner.render_error":`Cette vue n'a pas pu être affichée. Utilisez plutôt les actions load_shedder.* des outils de développement.`,"admin.empty.sources":`Aucune source`,"admin.empty.tiers":`Aucun palier`,"admin.empty.checks":`Aucune vérification`,"admin.trace.filter.all":`Tout`,"admin.trace.filter.applied":`Terminé`,"admin.trace.filter.would":`Aurait été appliqué`,"admin.trace.filter.refused":`Refusé`,"admin.trace.filter.failed":`En échec`,"admin.export.title":`Exporter la configuration`,"admin.export.failed":`L'export a échoué : {message}`,"admin.supply.candidates":`Candidats : {names}`,"admin.supply.evidence":`Indices : {text}`,"admin.source.watts":`{value} W`,"admin.source.amps":`{value} A`,"admin.source.over_target":`Au-dessus de la cible`,"admin.source.over_cap":`Au-dessus de la limite active`,"admin.tier.level":`Niveau {level}`,"admin.load.tier_missing":`Palier introuvable`,"admin.load.why_toggle":`Pourquoi maintenant : {name}`,"admin.trace.filter_target":`Appareil ou source`,"admin.trace.filter_outcome":`Résultat`,"admin.trace.target_removed":`Appareil ou source supprimé`,"admin.trace.show_forget":`Afficher les entrées internes`,"admin.trace.action.shed":`{target} délesté`,"admin.trace.action.restore":`{target} rétabli`,"admin.trace.action.gen_start":`{target} démarré`,"admin.trace.action.gen_stop":`{target} arrêté`,"admin.trace.action.forget":`{target} : état oublié`,"admin.trace.action.tier_off":`{target} : délestage désactivé`,"admin.trace.action.tier_on":`{target} : délestage réactivé`,"admin.trace.action.floor_reset":`{target} : seuil bas de la batterie réinitialisé`,"admin.section.activity.intro":`Ce que Load Shedder a fait, et pourquoi. Les plus récents d'abord.`,"admin.trace.day.today":`Aujourd'hui`,"admin.trace.day.yesterday":`Hier`,"admin.trace.empty.nothing.title":`Aucune activité pour l'instant`,"admin.trace.empty.nothing.text":`Les décisions s'affichent ici dès que Load Shedder agit ou agirait. L'observation seule enregistre ce qu'il aurait fait.`,"admin.trace.empty.none.title":`Rien ne correspond à ces filtres`,"admin.trace.empty.none.text":`Modifiez les filtres pour voir plus de ce que Load Shedder a fait.`,"admin.trace.show_all":`Tout afficher`,"admin.confirm.title":`Confirmation`,"admin.sites_loading":`Chargement des sites…`,"admin.field.not_a_number":`Saisissez un nombre.`,"admin.field.not_a_time":`Saisissez une heure, par exemple 22:00.`,"admin.field.remove_value":`Retirer {value}`,"admin.field.add_value":`Ajouter`,"admin.field.none":`Non défini`,"admin.field.choose":`Choisir`,"admin.picker.search":`Rechercher par nom ou identifiant d'entité`,"admin.picker.choose":`Choisir un capteur`,"admin.picker.no_match":`Aucune entité correspondante.`,"admin.picker.narrow":`Saisissez pour affiner la liste`,"admin.picker.used_by":`Utilisé par {name}`,"admin.picker.missing":`Introuvable`,"admin.picker.remove":`Retirer {name}`,"admin.picker.add":`+ Ajouter`,"admin.picker.add_sensor":`+ Ajouter un capteur`,"admin.live.unavailable":`Indisponible`,"admin.error.action_required":`Choisissez ce qu'il faut faire lors du délestage de cette charge.`,"admin.error.allowed_sources_required":`Choisissez au moins une source.`,"admin.error.band_hysteresis":`«\xA0Rétablir au-dessus de\xA0» doit être supérieur à «\xA0Délester sous\xA0».`,"admin.error.band_incomplete":`Saisissez les deux valeurs ou aucune.`,"admin.error.battery_exists":`Le site a déjà une batterie.`,"admin.error.battery_level_required":`Choisissez un capteur d'état de charge ou un capteur de tension.`,"admin.error.cap_required":`Saisissez un courant maximal ou une puissance maximale.`,"admin.error.entity_in_use":`Une autre charge gère déjà cette entité.`,"admin.error.evidence_required":`Choisissez au moins un capteur qui indique si l'alimentation est présente\xA0: capteur de puissance, de courant ou de tension, capteur marche/arrêt ou capteur de statut.`,"admin.error.hold_needs_switch":`Le mode «\xA0Maintien\xA0» nécessite une sortie de type interrupteur ou entrée logique. Choisissez-en une, ou passez en mode «\xA0Impulsion\xA0».`,"admin.error.house_load_entity_required":`Choisissez le capteur de consommation de la maison.`,"admin.error.invalid_duration":`Saisissez un nombre entier de minutes supérieur à 0.`,"admin.error.invalid_format":`Cette valeur n'est pas valide.`,"admin.error.invalid_position_map":`Associez chaque état à l'un des membres.`,"admin.error.invalid_state_map":`Utilisez uniquement connected, running, starting ou off comme valeurs, dans une liste de paires état\xA0: valeur.`,"admin.error.level_in_use":`Un autre palier a déjà ce niveau.`,"admin.error.member_in_other_group":`Une source ne peut être que dans un seul groupe.`,"admin.error.members_required":`Choisissez au moins deux sources.`,"admin.error.min_v_above_nominal":`La tension minimale ne doit pas dépasser la tension nominale.`,"admin.error.name_required":`Saisissez un nom.`,"admin.error.not_power_sensor":`Choisissez un capteur qui mesure la puissance en W, kW ou MW.`,"admin.error.out_of_range":`En dehors de la plage autorisée.`,"admin.error.out_of_range_between":`Saisissez une valeur de {min} à {max}{unit}.`,"admin.error.out_of_range_min":`Saisissez une valeur d'au moins {min}{unit}.`,"admin.error.preferred_required":`Choisissez la source préférée parmi les membres.`,"admin.error.preset_needs_percent":`Les préréglages sont en pourcentage. Saisissez vous-même les tensions pour une batterie mesurée en volts.`,"admin.error.rated_required":`Saisissez la puissance nominale, supérieure à 0\xA0W.`,"admin.error.role_taken":`Ce capteur a le même rôle qu'un autre capteur choisi. Choisissez un seul capteur par rôle.`,"admin.error.sensor_unusable":`Ce capteur ne peut pas être utilisé ici. Choisissez un capteur de puissance, de courant ou de tension, un capteur marche/arrêt ou un capteur de statut.`,"admin.error.threshold_required":`Un capteur de tension nécessite un seuil.`,"admin.error.tier_missing":`Ce palier n'existe plus.`,"admin.error.tolerant_incomplete":`Une limite tolérante nécessite la surcharge admise et la durée pendant laquelle elle est admise.`,"admin.error.value_required":`Choisissez une valeur.`,"admin.error.unknown":`Problème : {code}`,"admin.settings.advanced":`Avancé`,"admin.settings.topic.options.house_load":`Consommation de la maison`,"admin.settings.topic.options.limits":`Limites`,"admin.settings.topic.options.choices":`Choix proposés aux personnes`,"admin.settings.topic.options.notifications":`Notifications`,"admin.settings.topic.options.advanced":`Avancé`,"admin.settings.topic.tier.tier":`Palier de priorité`,"admin.settings.topic.tier.advanced":`Avancé`,"admin.settings.topic.load.target":`Appareil`,"admin.settings.topic.load.action":`Quand il est délesté`,"admin.settings.topic.load.power":`Puissance`,"admin.settings.topic.load.advanced":`Avancé`,"admin.field.options.margin_w":`Marge de sécurité`,"admin.field.options.nominal_v":`Tension secteur`,"admin.field.options.battery_floor_pct":`Seuil bas de la batterie`,"admin.field.options.notify_targets":`Envoyer les alertes à`,"admin.field.options.override_durations_min":`Garder allumé pendant`,"admin.field.options.pause_durations_min":`Mettre en pause pendant`,"admin.field.options.house_load.mode":`Comment Load Shedder la connaît`,"admin.field.options.house_load.entity_id":`Capteur de puissance de la maison`,"admin.field.options.restore_gap_s":`Délai entre deux rétablissements`,"admin.field.options.settle_s":`Attendre la stabilisation des mesures`,"admin.field.options.slow_sensor_warn_s":`Avertir quand un capteur est plus lent que`,"admin.field.options.notify_rate_limit_s":`Au plus une alerte de chaque type toutes les`,"admin.field.tier.name":`Nom`,"admin.field.tier.allowed_sources":`Fonctionne sur`,"admin.field.tier.preset":`Préréglage`,"admin.field.tier.shed_below":`Délester sous`,"admin.field.tier.restore_above":`Rétablir au-dessus de`,"admin.field.tier.band_applies_on":`Compte pendant l'alimentation par`,"admin.field.tier.permission_entity":`Uniquement quand ceci est actif`,"admin.field.tier.surplus_min_w":`Surplus solaire minimal`,"admin.field.tier.stale_policy":`Quand les mesures sont trop anciennes`,"admin.field.load.name":`Nom`,"admin.field.load.entity_id":`Appareil à commander`,"admin.field.load.tier_id":`Palier`,"admin.field.load.order":`Ordre de délestage dans son palier`,"admin.field.load.action":`Ce que fait Load Shedder`,"admin.field.load.power_entity":`Capteur de puissance`,"admin.field.load.current_entity":`Capteur de courant`,"admin.field.load.rated_w":`Puissance nominale`,"admin.field.load.surge_factor":`Pointe au démarrage`,"admin.field.load.min_on_s":`Reste allumé au moins`,"admin.field.load.min_off_s":`Reste éteint au moins`,"admin.field.load.related_entities":`Entités associées`,"admin.field.load.override_allowed":`On peut le maintenir allumé ou éteint à la main`,"admin.field.choice.house_load_mode.none":`Non utilisée`,"admin.field.choice.house_load_mode.measured":`Mesurée par un capteur`,"admin.field.choice.house_load_mode.derived":`Déduite de l'alimentation`,"admin.field.choice.house_load_mode.sum_of_loads":`Somme des charges gérées`,"admin.field.choice.stale_policy.hold":`Laisser les appareils en l'état`,"admin.field.choice.stale_policy.shed":`Délester les appareils`,"admin.field.choice.tier_preset.none":`Aucun préréglage`,"admin.field.choice.tier_preset.conservative":`Prudent (25 / 40)`,"admin.field.choice.tier_preset.balanced":`Équilibré (35 / 50)`,"admin.field.choice.tier_preset.aggressive":`Agressif (45 / 60)`,"admin.field.choice.tier_preset.custom":`Personnalisé`,"admin.field.choice.shed_action.turn_off":`Éteindre`,"admin.field.choice.shed_action.set_hvac_mode":`Régler le mode CVC`,"admin.field.choice.shed_action.set_preset":`Régler le préréglage`,"admin.field.choice.shed_action.set_temperature":`Régler la température`,"admin.field.choice.shed_action.set_operation_mode":`Régler le mode de fonctionnement`,"admin.field.choice.shed_action.set_water_temperature":`Régler la température de l'eau`,"admin.field.choice.shed_action.set_number":`Régler le nombre`,"admin.field.choice.shed_action.set_option":`Sélectionner une option`,"admin.settings.allow_battery_hint":`Cela ne compte que si {name} peut fonctionner sur batterie.`,"admin.settings.allow_battery":`Autoriser la batterie`,"admin.settings.action_value":`Valeur`,"admin.settings.section.options":`Paramètres du site`,"admin.settings.section.sources":`Sources`,"admin.settings.section.input_groups":`Groupes d'entrée`,"admin.settings.section.tiers":`Paliers`,"admin.settings.section.loads":`Charges`,"admin.settings.add_load":`+ Ajouter une charge`,"admin.settings.remove":`Supprimer`,"admin.settings.open_in_ha":`Ouvrir dans Home Assistant`,"admin.settings.move_up":`Monter {name}`,"admin.settings.move_down":`Descendre {name}`,"admin.settings.drag":`Glisser pour réordonner`,"admin.settings.moved":`{name} déplacé à la position {position}`,"admin.settings.remove_tier_title":`Supprimer le palier {name} ? Il contient encore des charges.`,"admin.settings.move_loads_to":`Déplacer ses charges vers`,"admin.settings.remove_loads_too":`Les supprimer aussi`,"admin.settings.action_reset":`La cible a changé, l'action de délestage a donc été réinitialisée.`,"admin.settings.remove_source_title":`Supprimer la source {name} ? Elle est encore utilisée.`,"admin.settings.take_out_of_them":`La supprimer et la retirer de ceux-ci`,"admin.settings.used_by_tiers":`Autorisée dans les paliers : {names}`,"admin.settings.used_by_groups":`Membre des groupes d'entrée : {names}`,"admin.settings.remove_group_too":`Supprimer aussi le groupe d'entrée {name}, qui n'aurait plus qu'une source`,"admin.settings.new_tier":`Nouveau palier`,"admin.settings.new_load":`Nouvelle charge`,"admin.settings.state_map.state":`État {state}`,"admin.settings.state_map.unmapped":`Non associé`,"admin.settings.state_map.title":`Ce que signifie chaque état de {name}`,"admin.settings.state_map.help":`Les états laissés sur « Non associé » sont traités comme inconnus.`,"admin.settings.work_out_roles":`Déterminer les rôles`,"admin.settings.reverse_direction":`Inverser le sens`,"admin.settings.roles_stale":`Capteurs modifiés — déterminez à nouveau les rôles`,"admin.settings.role.flow":`flux de puissance`,"admin.settings.role.line_live":`présence de tension sur la ligne (marche/arrêt)`,"admin.settings.role.status":`statut`,"admin.settings.role.hint":`indice`,"admin.settings.role.line_voltage":`tension de ligne (indique que la ligne est sous tension)`,"admin.settings.role.voltage":`tension (conversion entre watts et ampères)`,"admin.settings.role.current":`courant`,"admin.settings.role.soc":`état de charge`,"admin.settings.role.battery_voltage":`tension de la batterie`,"admin.settings.role.battery_power":`puissance de la batterie`,"admin.settings.role.capacity":`capacité`,"admin.settings.role.solar":`puissance solaire`,"admin.settings.role_short.flow":`puissance fournie`,"admin.settings.role_short.line_live":`indique qu'il est sous tension`,"admin.settings.role_short.line_live_generator":`indique qu'il fonctionne`,"admin.settings.role_short.line_voltage":`indique qu'il est sous tension`,"admin.settings.role_short.line_voltage_generator":`indique qu'il fonctionne`,"admin.settings.role_short.status":`son statut`,"admin.settings.role_short.hint":`un indice`,"admin.settings.role_short.voltage":`tension`,"admin.settings.role_short.current":`courant`,"admin.settings.role_short.soc":`charge`,"admin.settings.role_short.battery_voltage":`tension de la batterie`,"admin.settings.role_short.battery_power":`puissance de la batterie`,"admin.settings.role_short.capacity":`capacité`,"admin.settings.role_short.solar":`puissance solaire`,"admin.settings.note.battery_voltage_dropped":`Le capteur de tension de la batterie est ignoré car un capteur d'état de charge a été choisi.`,"admin.settings.note.cannot_tell_apart":`Load Shedder ne peut pas distinguer les deux sources sans capteur propre à chacune ; tant que l'entrée est sous tension, il applique la limite la plus basse.`,"admin.settings.note.slow_sensor":`Ce capteur se met à jour lentement, une limite stricte peut donc réagir trop tard. Si l'onduleur impose lui-même la limite, réglez-le sous Limite du disjoncteur ; sinon choisissez un capteur de flux plus rapide.`,"admin.settings.suggest_failed":`Impossible de rechercher cette cible. Choisissez-la à nouveau quand l'entité existera.`,"admin.settings.changes_region":`Modifications non enregistrées`,"admin.settings.count":`{count} modifications`,"admin.settings.count_one":`1 modification`,"admin.settings.problem_count":`{count} problèmes`,"admin.settings.problem_count_one":`1 problème`,"admin.settings.show":`Afficher`,"admin.settings.discard":`Abandonner`,"admin.settings.save":`Enregistrer`,"admin.settings.saving":`Enregistrement…`,"admin.settings.conflict":`Ce site a été modifié ailleurs : vos modifications ne peuvent pas être enregistrées par-dessus. Concerné :`,"admin.settings.reload":`Recharger`,"admin.settings.keep_editing":`Garder mes modifications pour l'instant`,"admin.settings.discard_confirm":`Abandonner toutes vos modifications non enregistrées ?`,"admin.settings.leave_confirm":`Vos modifications non enregistrées restent dans cet onglet du navigateur. Quitter cette page ?`,"admin.settings.remove_warning":`La suppression efface les appareils, les entités et l'historique de ces éléments :`,"admin.settings.earlier_problems":`Ce site a des problèmes enregistrés auparavant. Corrigez-les pour enregistrer.`,"admin.settings.restore":`Vous avez des modifications non enregistrées dans cet onglet du navigateur.`,"admin.settings.restore_action":`Restaurer`,"admin.settings.restore_stale":`Vos anciennes modifications non enregistrées ne correspondent plus à ce site et ont été abandonnées.`,"admin.settings.save_failed":`L'enregistrement a échoué ; rien n'a été modifié`,"admin.settings.not_back":`Le site n'est pas revenu après l'enregistrement (état : {state}). Vérifiez-le dans Home Assistant.`,"admin.settings.not_loaded":`Ce site n'est pas chargé pour le moment. Vos modifications sont conservées.`,"admin.settings.load_failed":`Le site n'a pas pu être lu. Nouvelle tentative…`,"admin.settings.reloading":`Enregistré. Rechargement du site…`,"admin.settings.loading":`Chargement du site…`,"admin.settings.entry_state.loaded":`Chargé`,"admin.settings.entry_state.setup_in_progress":`Configuration en cours`,"admin.settings.entry_state.setup_error":`Échec de la configuration`,"admin.settings.entry_state.setup_retry":`Nouvelle tentative en attente`,"admin.settings.entry_state.not_loaded":`Non chargé`,"admin.settings.entry_state.failed_unload":`Échec du déchargement`,"admin.settings.entry_state.migration_error":`Échec de la migration`,"admin.settings.entry_state.unload_in_progress":`Déchargement en cours`,"admin.settings.topic.source.sensors":`Nom et capteurs`,"admin.settings.topic.source.limit":`Limite du disjoncteur`,"admin.settings.topic.source.generator":`Contrôle du groupe électrogène`,"admin.settings.topic.source.advanced":`Avancé`,"admin.settings.sub.how_it_starts":`Comment il démarre`,"admin.settings.sub.when_to_run":`Quand le lancer`,"admin.settings.more.limits":`Autres réglages de limite`,"admin.settings.more.quiet":`Heures calmes`,"admin.settings.more.runtimes":`Durées de marche et contrôle des défaillances`,"admin.settings.more.input_sensors":`Capteurs d'entrée et de position`,"admin.settings.gate.generator":`Load Shedder démarre et arrête le groupe électrogène`,"admin.settings.gate.generator_off":`Désactivé : vous le démarrez vous-même. Activez pour choisir l'interrupteur qui le démarre, et quand.`,"admin.placeholder.no_limit":`Sans limite`,"admin.help.source.group":`Choisissez l'autre source si les deux alimentent la maison par la même entrée de l'onduleur.`,"admin.help.source.sensors_grid":`Load Shedder lit ces capteurs pour savoir si le réseau est présent et quelle puissance il fournit.`,"admin.help.input_group.members":`Sources qui alimentent la maison par cette même entrée d'onduleur.`,"admin.help.input_group.mode":`Automatique : un inverseur de source choisit la source de lui-même.`,"admin.help.input_group.preferred":`La source que l'inverseur choisit quand les deux sont présentes.`,"admin.help.source.sensors_generator":`Load Shedder lit ces capteurs pour savoir si le groupe électrogène tourne et quelle puissance il fournit.`,"admin.help.source.sensors_solar":`Load Shedder utilise la production solaire pour garder des appareils allumés quand il y a un excédent.`,"admin.help.source.advanced":`Réglage du flux de puissance, de la présence de ligne et de la tension, et sens de chaque état d'un capteur d'état.`,"admin.help.source.cap.target_pct":`Load Shedder commence à délester au-dessus de {pct} % du disjoncteur : {amps} A ici.`,"admin.help.source.cap.inverter_limit_entity":`Un capteur qui indique le courant que l'onduleur autorise depuis cette source.`,"admin.help.source.cap.profile":`Certains disjoncteurs tiennent une petite surcharge un moment. Load Shedder attend alors avant de délester.`,"admin.help.source.generator.output_mode":`Maintien : l'interrupteur reste activé tant que le groupe doit tourner. Impulsion : un appui court le démarre et un autre l'arrête.`,"admin.help.source.generator.warmup_s":`Load Shedder attend ce délai après le démarrage avant de compter sur sa puissance.`,"admin.help.source.generator.household_may_start":`Affiche Démarrer et Arrêter pour ce groupe électrogène sur le panneau des habitants.`,"admin.help.source.voltage.min_v":`En dessous, la ligne est considérée comme hors tension.`,"admin.settings.topic.input_group.members":`Nom et sources`,"admin.settings.topic.input_group.mode":`Comment l'entrée commute`,"admin.field.source.name":`Nom`,"admin.field.source.sensors":`Capteurs`,"admin.field.source.group":`Partage une entrée d'onduleur avec`,"admin.field.source.cap.max_current_a":`Calibre du disjoncteur`,"admin.field.source.cap.max_power_w":`Puissance maximale`,"admin.field.source.cap.target_pct":`Rester sous`,"admin.field.source.cap.profile":`Quand la limite est dépassée`,"admin.field.source.cap.tolerant_over_pct":`Surcharge admise`,"admin.field.source.cap.tolerant_duration_s":`Jusqu'à`,"admin.field.source.cap.inverter_enforced":`L'onduleur limite ce qu'il tire de cette source`,"admin.field.source.cap.inverter_limit_entity":`Limite de l'onduleur pour cette source (facultatif)`,"admin.field.source.generator.output_entity":`Interrupteur de démarrage`,"admin.field.source.generator.output_mode":`Fonctionnement de l'interrupteur`,"admin.field.source.generator.starting":`Capteur de démarrage`,"admin.field.source.generator.starting.state_map":`États du capteur de démarrage`,"admin.field.source.generator.warmup_s":`Montée en température`,"admin.field.source.generator.start_soc_below":`Démarrer quand la batterie est sous`,"admin.field.source.generator.start_load_above_w":`Démarrer quand la consommation dépasse`,"admin.field.source.generator.start_permission_entity":`Autorisation de démarrage`,"admin.field.source.generator.stop_soc_above":`Arrêter quand la batterie est au-dessus de`,"admin.field.source.generator.stop_load_below_w":`Arrêter quand la consommation est sous`,"admin.field.source.generator.stop_when_source_available":`Arrêter au retour de cette source`,"admin.field.source.generator.quiet_start":`Heures calmes de`,"admin.field.source.generator.quiet_end":`Heures calmes jusqu'à`,"admin.field.source.generator.quiet_start_soc_below":`Heures calmes : démarrer quand la batterie est sous`,"admin.field.source.generator.quiet_start_load_above_w":`Heures calmes : démarrer quand la consommation dépasse`,"admin.field.source.generator.min_run_s":`Durée de marche minimale`,"admin.field.source.generator.max_run_s":`Durée de marche maximale`,"admin.field.source.generator.cooldown_s":`Refroidissement`,"admin.field.source.generator.rest_s":`Repos`,"admin.field.source.generator.fail_start_s":`Échec de démarrage après`,"admin.field.source.generator.fail_stop_s":`Échec d'arrêt après`,"admin.field.source.generator.household_may_start":`Les habitants peuvent le démarrer`,"admin.field.source.flow.threshold":`Seuil du flux de puissance`,"admin.field.source.flow.sign":`Sens du flux de puissance`,"admin.field.source.flow.max_age_s":`Âge maximal du flux de puissance`,"admin.field.source.evidence:line_live.threshold":`Seuil de présence de la ligne`,"admin.field.source.evidence:line_live.on_states":`États de présence de la ligne`,"admin.field.source.evidence:line_live.max_age_s":`Âge maximal de la présence de la ligne`,"admin.field.source.evidence:hint.entity_id":`Capteur indice`,"admin.field.source.evidence:status.state_map":`États du capteur de statut`,"admin.field.source.evidence:hint.state_map":`États du capteur indice`,"admin.field.source.voltage.nominal_v":`Tension nominale`,"admin.field.source.voltage.min_v":`Tension minimale`,"admin.field.source.voltage.pf_estimate":`Facteur de puissance`,"admin.field.source.battery.power_sign":`Sens de la puissance`,"admin.field.source.battery.capacity_kwh":`Capacité`,"admin.field.source.battery.inverter_output_entity":`Capteur de puissance de sortie (facultatif)`,"admin.field.input_group.name":`Nom`,"admin.field.input_group.members":`Sources`,"admin.field.input_group.add_source":`+ Ajouter une source`,"admin.field.input_group.mode":`Comment l'entrée commute`,"admin.field.input_group.input_present.entity_id":`Capteur d'entrée`,"admin.field.input_group.input_present.threshold":`Seuil`,"admin.field.input_group.input_present.on_states":`États « actif »`,"admin.field.input_group.input_present.max_age_s":`Âge maximal`,"admin.field.input_group.preferred":`Source préférée`,"admin.field.input_group.position.entity_id":`Capteur de position`,"admin.field.choice.cap_profile.strict":`Agir immédiatement`,"admin.field.choice.cap_profile.tolerant":`Tolérer une courte surcharge`,"admin.field.choice.output_mode.hold":`Maintien`,"admin.field.choice.output_mode.pulse":`Impulsion`,"admin.field.choice.sign.normal":`Normal`,"admin.field.choice.sign.reversed":`Inversé`,"admin.field.choice.group_mode.manual":`À la main`,"admin.field.choice.group_mode.ats":`Commutation automatique`,"admin.field.choice.status_value.connected":`Connecté`,"admin.field.choice.status_value.running":`En marche`,"admin.field.choice.status_value.starting":`Démarrage`,"admin.field.choice.status_value.off":`Arrêté`,"admin.settings.add_source":`+ Ajouter une source d'énergie`,"admin.settings.source_kind":`Quel type de source d'énergie ?`,"admin.field.choice.source_kind.grid":`Réseau`,"admin.field.choice.source_kind.generator":`Groupe électrogène`,"admin.field.choice.source_kind.battery":`Batterie`,"admin.field.choice.source_kind.solar":`Solaire`,"admin.settings.breaker_size":`Calibre du disjoncteur`,"admin.settings.sensors_help":`Préremplis avec les capteurs qui semblent appartenir à cette source. Load Shedder détermine ce que chacun lui indique.`,"admin.settings.breaker_help":`Les autres réglages de limite se trouvent sur la page de la source une fois celle-ci ajoutée.`,"admin.settings.generator_later":`Vous pouvez l'activer maintenant ou plus tard depuis sa page.`,"admin.settings.shares_input_with":`Partage une entrée de l'onduleur avec`,"admin.settings.shares_none":`Ne partage pas`,"admin.settings.input_sensor":`Capteur qui indique que l'entrée partagée est sous tension`,"admin.settings.position_map":`Quelle source est connectée dans chaque état`,"admin.settings.use_map":`Utiliser cette correspondance`,"admin.settings.working":`Détermination des rôles…`,"admin.settings.add_to_changes":`Ajouter aux modifications`,"admin.settings.new_source":`Nouvelle source d'énergie`,"admin.settings.new_group":`Nouveau groupe d'entrée`,"admin.error.infer_failed":`Load Shedder n'a pas pu le déterminer. Réessayez.`,"admin.error.other_source_edited":`{name} a des modifications non enregistrées : enregistrez-les ou annulez-les d'abord.`,"admin.settings.add_group":`+ Ajouter un groupe d'entrée`,"admin.settings.shared.none":`Ne partage pas d'entrée`,"admin.settings.shared.join":`Rejoindre {name}`,"admin.settings.shared.form":`Partager avec {name}`,"admin.settings.group_must_go":`Quitter le groupe n'y laisse qu'une source : le groupe doit donc être supprimé aussi.`,"admin.settings.remove_group":`Supprimer le groupe`,"admin.settings.position_sensor":`Capteur qui indique quelle source est connectée`,"admin.setup.title":`Terminer la configuration`,"admin.setup.count":`· {done} sur {total} terminées`,"admin.setup.step_sources":`Ajouter des sources d'énergie`,"admin.setup.step_problems":`Corriger les problèmes`,"admin.setup.step_tiers":`Créer des paliers`,"admin.setup.step_loads":`Ajouter des charges`,"admin.setup.step_monitor":`Désactiver l'observation seule`,"admin.setup.about_sources":`d'où la maison tire son énergie`,"admin.setup.about_tiers":`groupes qui sont délestés ensemble`,"admin.setup.about_loads":`les appareils que Load Shedder commute`,"admin.setup.about_monitor":`laisser Load Shedder commuter les appareils`,"admin.setup.sources_count":`Sources : {n}`,"admin.setup.fix":`Corriger`,"admin.setup.fix_item":`Corriger {name}`,"admin.setup.start":`Commencer`,"admin.setup.turn_off":`Désactiver`,"admin.power.title":`Puissance actuelle`,"admin.power.w":`{value} W`,"admin.power.kw":`{value} kW`,"admin.power.v":`{value} V`,"admin.power.unknown":`Impossible de savoir quelle source alimente la maison`,"admin.power.a":`{value} A`,"admin.power.of.grid":`{used} sur les {size} du réseau`,"admin.power.of.generator":`{used} sur les {size} du groupe électrogène`,"admin.power.of.inverter":`{used} sur les {size} de l'onduleur`,"admin.power.mark":`Coupe des appareils à partir de {target}`,"admin.power.over":`Limite dépassée · coupe des appareils à partir de {target}`,"admin.power.limit_fallback":`{sensor} ne renvoie pas de valeur. La valeur saisie ({size}) est utilisée.`,"admin.power.limit_none":`Aucune limite d'onduleur : Load Shedder ne peut pas protéger votre onduleur contre la surcharge.`,"admin.power.limit_unknown":`Limite de l'onduleur inconnue : {sensor} ne renvoie pas de valeur. Load Shedder ne peut pas protéger votre onduleur tant que ce n'est pas le cas.`,"admin.power.open":`Ouvrir`,"admin.shedding.title":`Délestage`,"admin.shedding.none":`Rien n'est délesté`,"admin.shedding.switched_off":`Appareils délestés : {n}`,"admin.shedding.monitor_only":`Observation seule`,"admin.status.monitor_only":`observation seule`,"admin.setup.start_step":`Commencer : {step}`,"admin.setup.turn_off_monitor":`Désactiver l'observation seule`,"admin.source.cant_tell":`Impossible de le savoir : aucun capteur ne l'indique`,"admin.source.not_live":`Inactive`,"admin.source.live":`Active`,"admin.source.problem":`Problème`,"admin.battery.percent":`{soc} %`,"admin.generator.start":`Démarrer`,"admin.generator.stop":`Arrêter`,"admin.generator.start_named":`Démarrer {name}`,"admin.generator.stop_named":`Arrêter {name}`,"admin.action.clear_failed_start_named":`Effacer l'échec de démarrage : {name}`,"admin.action.clear_lockout_named":`Lever le verrouillage : {name}`,"admin.load.back_in":`de retour dans environ {eta}`,"admin.load.why":`Pourquoi`,"admin.tiers.title":`Paliers et charges`,"admin.tiers.create":`Créer un palier`,"admin.details.title":`Détails`,"admin.details.subtitle":`Comment Load Shedder a décidé`,"admin.details.supply_value":`{source} : {evidence}`,"admin.details.also_possible":`Aussi possible`,"admin.details.none":`Aucune`,"admin.details.room":`Puissance disponible de {name}`,"admin.details.room_left":`{room} restants`,"admin.details.room_target":`{room} restants avant la cible de {target}`,"admin.details.battery":`Batterie`,"admin.details.readings":`Mise à jour des mesures`,"admin.details.every_min":`environ toutes les {n} min`,"admin.details.every_s":`environ toutes les {n} s`,"admin.details.limit":`Limite active : {value}`,"admin.supply.removed":`Appareil ou source supprimé`,"admin.details.room_over":`dépassement de {room}`,"admin.details.room_over_target":`dépassement de {room} au-delà de la cible de {target}`,"admin.row.sensors.one":`{count} capteur`,"admin.row.sensors.other":`{count} capteurs`,"admin.row.devices.one":`{count} appareil`,"admin.row.devices.other":`{count} appareils`,"admin.row.band":`Délesté sous {shed} {unit} de batterie, rétabli au-dessus de {restore} {unit}`,"admin.row.runs_on":`alimenté par {names}`,"admin.row.no_sources":`Aucune source pour l'instant`,"admin.row.no_device":`Aucun appareil choisi pour l'instant`,"admin.sources.title":`Sources d'énergie`,"admin.sources.groups_line":`Sources qui alimentent la maison par la même entrée d'onduleur.`,"admin.sources.empty.title":`Aucune source d'énergie pour l'instant`,"admin.sources.empty.text":`Ajoutez le réseau, un groupe électrogène, une batterie ou le solaire pour que Load Shedder sache ce qui alimente la maison.`,"admin.sources.problem":`{name} :`,"admin.row.changed":`Modifié`,"admin.row.will_be_removed":`Sera supprimé`,"admin.row.problems.one":`Problème`,"admin.row.problems.other":`{count} problèmes`,"admin.row.undo":`Annuler la suppression`,"admin.tiers.empty.title":`Aucun palier pour l'instant`,"admin.tiers.empty.text":`Un palier est un groupe d'appareils délestés ensemble par Load Shedder. Créez-en un pour commencer.`,"admin.tiers.add":`+ Créer un palier`,"admin.loads.empty.title":`Aucune charge pour l'instant`,"admin.loads.empty.text":`Ajoutez les appareils que Load Shedder peut délester.`,"admin.loads.no_tier.title":`Créez d'abord un palier`,"admin.loads.no_tier.text":`Chaque charge appartient à un palier : c'est le palier qui décide quand elle est délestée.`,"admin.loads.go_tiers":`Aller aux paliers`,"admin.item.menu_label":`Autres actions pour {name}`,"admin.item.revert.source":`Annuler les modifications de cette source`,"admin.item.revert.tier":`Annuler les modifications de ce palier`,"admin.item.revert.load":`Annuler les modifications de cette charge`,"admin.item.revert.input_group":`Annuler les modifications de ce groupe d'entrée`,"admin.settings.topic.source.inverter":`Onduleur`,"admin.help.source.battery.advanced":`Capacité et sens de la puissance.`,"admin.help.source.battery.inverter_limit":`La puissance maximale que votre onduleur peut fournir à la fois. Load Shedder coupe des appareils avant que la maison ne la dépasse, tant qu'elle fonctionne sur la batterie.`,"admin.help.source.battery.inverter_output":`Sans lui, Load Shedder utilise la puissance de la maison.`,"admin.field.source.battery.inverter_max_output":`Sortie maximale`,"admin.inverter.no_limit":`Aucune limite d'onduleur : Load Shedder ne peut pas protéger votre onduleur d'une surcharge.`,"admin.inverter.mode_number":`Saisir un nombre`,"admin.inverter.mode_sensor":`Utiliser un capteur`,"admin.inverter.found":`Trouvé dans Home Assistant : {name} · {value}`,"admin.inverter.use_it":`L'utiliser`,"admin.inverter.use_it_named":`Utiliser {name}`,"admin.setup.recommended":`Recommandé : définir la sortie maximale de l'onduleur`,"admin.setup.recommended_about":`pour que Load Shedder puisse le protéger sur batterie`,"admin.setup.set_it":`Définir`,"admin.setup.set_it_about":`Définir la sortie maximale de l'onduleur`,"admin.power.recommended":`Définissez la sortie maximale de l'onduleur pour que Load Shedder puisse le protéger.`,"admin.now.title":`En ce moment`,"admin.now.keep":`Le garder`,"admin.now.on_for":`Allumé pendant {duration}`,"admin.now.off":`Éteint`,"admin.now.keep_help":`Prend effet tout de suite. Ne fait pas partie de vos modifications non enregistrées. Automatique laisse Load Shedder décider de nouveau.`,"admin.now.not_allowed":`Personne ne peut forcer cet appareil en marche ou à l'arrêt à la main. Activez cette option sous Avancé.`,"admin.now.save_to_apply":`Enregistrez pour appliquer votre modification à ceci.`,"admin.now.locked_help":`Load Shedder n'y touche plus tant que vous n'avez pas levé le verrouillage.`,"admin.now.until":`jusqu'à {time}`,"admin.now.keep_unavailable":`Forcer la marche ou l'arrêt n'est pas disponible pour le moment.`,"admin.field.tier.position":`Délestage`,"admin.settings.topic.tier.band":`Batterie`,"admin.settings.topic.tier.devices":`Appareils de ce palier`,"admin.help.tier.position":`Changez l'ordre sur la page Paliers.`,"admin.help.tier.allowed_sources":`Ses appareils peuvent rester allumés tant que l'une de ces sources alimente la maison. Choisissez-en au moins une.`,"admin.help.tier.preset":`{list}, ou vos propres valeurs.`,"admin.help.tier.advanced":`Uniquement quand un interrupteur est activé, surplus solaire minimal, et que faire quand les mesures sont trop anciennes.`,"admin.settings.more.battery":`Plus de réglages de la batterie`,"admin.tier.position.first":`En premier, avant {names}`,"admin.tier.position.last":`En dernier, après {names}`,"admin.tier.position.middle":`Après {before}, avant {after}`,"admin.tier.position.only":`Le seul palier`,"admin.settings.topic.load.now":`En ce moment`,"admin.help.load.entity_id":`Un appareil ne peut appartenir qu'à une seule charge.`,"admin.help.load.order":`Les numéros les plus bas sont délestés en premier. Laissez vide pour le mettre en dernier.`,"admin.help.load.action":`Les choix viennent de l'appareil : l'éteindre, ou changer un réglage qui consomme moins.`,"admin.help.load.power_entity":`Load Shedder lit ce qu'il consomme en ce moment.`,"admin.help.load.rated_w":`Puissance habituelle en marche. Sert de taille quand il n'y a pas de mesure.`,"admin.help.load.surge_factor":`Combien de fois sa puissance nominale il appelle au démarrage : 3 pour un compresseur, 1 pour un radiateur.`,"admin.help.load.min_times":`Protège les compresseurs.`,"admin.help.load.override_allowed":`Affiche les choix « Le garder » pour cet appareil.`,"admin.help.load.advanced":`Pointe au démarrage, durées minimales d'allumage et d'arrêt, entités liées, et si l'on peut le maintenir allumé ou éteint à la main.`,"admin.picker.add_entity":`+ Ajouter une entité`,"admin.field.load.action_value.set_temperature":`Température`,"admin.field.load.action_value.set_water_temperature":`Température de l'eau`,"admin.field.load.action_value.set_hvac_mode":`Mode CVC`,"admin.field.load.action_value.set_preset":`Préréglage`,"admin.field.load.action_value.set_operation_mode":`Mode de fonctionnement`,"admin.field.load.action_value.set_number":`Nombre`,"admin.field.load.action_value.set_option":`Option`,"admin.help.options.margin_w":`Gardée libre sous chaque limite.`,"admin.help.options.battery_floor_pct":`Les appareils sont coupés avant que la batterie ne passe sous ce seuil.`,"admin.help.options.nominal_v":`Sert à convertir les ampères en watts.`,"admin.help.options.house_load.mode":`Autres choix : calculée à partir de l'alimentation, ou somme des appareils gérés.`,"admin.help.options.override_durations_min":`Proposées quand quelqu'un garde un appareil allumé à la main.`,"admin.help.options.pause_durations_min":`Proposées quand quelqu'un met le délestage en pause sur le panneau du foyer.`,"admin.help.options.advanced":`Délais : l'écart entre deux rétablissements, le temps de stabilisation des mesures et le moment où un capteur est jugé lent.`,"admin.menu.import":`Importer les paramètres`,"admin.menu.import_dirty":`Enregistrez ou annulez d'abord vos modifications`,"admin.import.title":`Importer les paramètres`,"admin.import.choose.title":`Choisir un fichier`,"admin.import.choose.intro":`Remplace les sources, groupes d'entrée, paliers, charges et paramètres du site de {site} par ceux d'un fichier exporté depuis Load Shedder. Vous voyez ce qui change avant que quoi que ce soit ne soit remplacé.`,"admin.import.choose.button":`Choisir un fichier`,"admin.import.choose.hint":`Un fichier .json issu de « Exporter les paramètres »`,"admin.import.choose.export_line":`Pour garder une copie des paramètres actuels, exportez-les d'abord.`,"admin.import.preview.title":`Ce qui change`,"admin.import.another":`Choisir un autre fichier`,"admin.import.group.added":`Ajouté`,"admin.import.group.changed":`Modifié`,"admin.import.group.removed":`Supprimé`,"admin.import.group.options":`Paramètres du site`,"admin.import.kind.source":`source d'énergie`,"admin.import.kind.input_group":`groupe d'entrée`,"admin.import.kind.tier":`palier`,"admin.import.kind.load":`charge`,"admin.import.other_settings":`Autres paramètres`,"admin.import.other_items":`Un élément du fichier`,"admin.import.remove_warning":`Supprimer un élément supprime son appareil et l'historique de ses entités dans Home Assistant.`,"admin.import.note":`Les éléments que le fichier ne modifie pas ne sont pas listés. « Observation seule » n'est jamais reprise d'un fichier : le site garde son réglage actuel.`,"admin.import.cancel":`Annuler`,"admin.import.replace":`Remplacer la configuration de ce site`,"admin.import.error.heading":`Ce fichier ne peut pas être importé`,"admin.import.error.unknown_entities":`Ces entités n'existent pas dans Home Assistant : {entities}`,"admin.import.error.id_clash":`Certains de ses éléments appartiennent déjà à un autre site, {site} : {names}`,"admin.import.error.retyped":`Certains éléments du fichier ont ici un type différent : {names}`,"admin.import.error.problems.one":`Le fichier a {count} problème`,"admin.import.error.problems.other":`Le fichier a {count} problèmes`,"admin.import.error.fix_hint":`Corrigez-les dans le site d'où vient le fichier, puis exportez-le de nouveau.`,"admin.import.error.nothing_changed":`Rien n'a été modifié.`,"admin.import.error.not_a_file":`Ce n'est pas un fichier de paramètres de Load Shedder.`,"admin.import.error.newer_version":`Ce fichier vient d'une version plus récente de Load Shedder. Mettez d'abord Load Shedder à jour.`,"admin.import.error.failed":`Le fichier n'a pas pu être vérifié : {message}`,"admin.import.confirm.title":`Remplacer la configuration de {site} ?`,"admin.import.confirm.body":`{added}, {changed} et {removed}.`,"admin.import.confirm.added.one":`{count} élément est ajouté`,"admin.import.confirm.added.other":`{count} éléments sont ajoutés`,"admin.import.confirm.changed.one":`{count} modifié`,"admin.import.confirm.changed.other":`{count} modifiés`,"admin.import.confirm.removed.one":`{count} supprimé`,"admin.import.confirm.removed.other":`{count} supprimés`,"admin.import.confirm.removed_names.one":`L’appareil de {names} et son historique seront supprimés.`,"admin.import.confirm.removed_names.other":`{names} : leurs appareils et leur historique seront supprimés.`,"admin.import.confirm.undone":`Cette action est irréversible.`,"admin.import.confirm.replace":`Remplacer`,"admin.import.conflict":`Les paramètres de {site} ont changé depuis cet aperçu. Rien n’a été remplacé.`,"admin.import.preview_again":`Actualiser l’aperçu`,"admin.import.error.replace_failed":`La configuration n’a pas pu être remplacée : {message}`,"admin.import.done":`Paramètres importés`,"admin.import.error.lost":`Connexion perdue avant la réponse de Home Assistant. La configuration a peut-être été remplacée.`}},dr=new Set([`ar`]);function fr(e,t){let n=e.toLowerCase().split(/[-_]/)[0]??``,r=n===`ar`||n===`fr`?n:`en`,i=t[r]??{},a=t.en??{},o=new Intl.PluralRules(r),s=r===`en`?o:new Intl.PluralRules(`en`),c=(e,t)=>{if(`${e}.other`in i||`${e}.other`in a)return i[`${e}.${o.select(t)}`]??i[`${e}.other`]??a[`${e}.${s.select(t)}`]??a[`${e}.other`]};return{t:(e,t)=>{let n=t?.count,r=(typeof n==`number`?c(e,n):void 0)??i[e]??a[e]??e;return t===void 0?r:r.replace(/\{(\w+)\}/g,(e,n)=>n in t?String(t[n]):e)},dir:dr.has(r)?`rtl`:`ltr`,lang:r}}function pr(e){return fr(e,ur)}function mr(e){return e instanceof Error?e.message:typeof e==`string`?e:typeof e==`object`&&e&&`message`in e&&typeof e.message==`string`?e.message:``}function hr(e){return e.callWS({type:`load_shedder/version`})}var C=[S,o`
    ul {
      list-style: none;
      margin: 0;
      padding: 0;
    }
    h3,
    h4 {
      margin-block: 8px 4px;
      margin-inline: 0;
    }
    .ls-section {
      margin-block-end: 16px;
    }
    .ls-item {
      border-block-end: 1px solid var(--ls-divider);
      padding-block: 4px;
    }
    .ls-item:last-child {
      border-block-end: none;
    }
    .ls-result-blocks {
      font-weight: 700;
    }
    a {
      display: inline-flex;
      align-items: center;
      box-sizing: border-box;
      min-block-size: 48px;
      min-inline-size: 48px;
      padding-inline: 8px;
    }
    select {
      box-sizing: border-box;
      min-block-size: 48px;
      padding-inline: 8px;
      font: inherit;
      color: var(--ls-text);
      background: var(--ls-surface);
      border: 1px solid var(--ls-divider);
      border-radius: var(--ls-radius);
    }
  `];b(`ls-card`,class extends v{static{this.properties={heading:{type:String},headingNote:{type:String},level:{type:Number},_hasActions:{state:!0}}}static{this.styles=o`
    ${S}
    :host {
      display: block;
      box-sizing: border-box;
      min-inline-size: 0;
      background: var(--ls-surface);
      border: 1px solid var(--divider-color, #e0e0e0);
      border-radius: var(--ha-card-border-radius, 12px);
      box-shadow: var(--ha-card-box-shadow, none);
    }
    .card {
      padding-block: var(--ls-space-4);
      padding-inline: var(--ls-space-4);
      min-inline-size: 0;
    }
    h2,
    h3 {
      margin-block: 0 var(--ls-space-2);
      margin-inline: 0;
      font-size: var(--ls-font-heading);
      font-weight: 600;
      overflow-wrap: anywhere;
    }
    h2:focus,
    h3:focus {
      outline: none;
    }
    h2:focus-visible,
    h3:focus-visible {
      outline: 2px solid var(--ls-accent);
      outline-offset: 2px;
    }
    .note {
      color: var(--ls-text-secondary);
      font-size: var(--ls-font-small);
      font-weight: 400;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: var(--ls-space-2);
      margin-block-start: var(--ls-space-4);
    }
  `}constructor(){super(),this._onActionsChange=e=>{this._hasActions=e.target.assignedNodes({flatten:!0}).length>0},this.level=2,this._hasActions=!1}firstUpdated(){this._hasActions=this.querySelector(`:scope > [slot="actions"]`)!==null}focusHeading(){this.renderRoot.querySelector(`h2, h3`)?.focus()}render(){let e=this.heading??``,t=this.headingNote??``,n=t===``?e:g`${e} <span class="note">${t}</span>`;return g`<div class="card">
      ${e===``?_:this.level===3?g`<h3 tabindex="-1">${n}</h3>`:g`<h2 tabindex="-1">${n}</h2>`}
      <slot></slot>
      <slot name="actions" class=${this._hasActions?`actions`:``} @slotchange=${this._onActionsChange}></slot>
    </div>`}});var gr={ok:`mdi:check-circle`,warning:`mdi:alert-circle-outline`,error:`mdi:close-circle`,neutral:`mdi:information-outline`};b(`ls-status-pill`,class extends v{static{this.properties={tone:{type:String},label:{type:String},icon:{type:String}}}static{this.styles=o`
    ${S}
    :host {
      display: inline-block;
      min-inline-size: 0;
    }
    .pill {
      display: inline-flex;
      align-items: center;
      gap: var(--ls-space-1);
      padding-block: 2px;
      padding-inline: var(--ls-space-2);
      --ls-pill-tint: color-mix(in srgb, var(--ls-pill-color) 16%, transparent);
      background: var(--ls-pill-tint);
      border: 0;
      border-radius: 10px;
      color: color-mix(in srgb, var(--ls-pill-color) 40%, var(--ls-text));
      font-size: 12px;
      font-weight: 500;
      overflow-wrap: break-word;
    }
    .pill .ls-icon {
      color: inherit;
      --mdc-icon-size: 14px;
    }
    .ok {
      --ls-pill-color: var(--ls-success);
    }
    .warning {
      --ls-pill-color: var(--ls-warning);
    }
    .error {
      --ls-pill-color: var(--ls-error);
    }
    .neutral {
      --ls-pill-color: var(--ls-text-secondary);
    }
  `}constructor(){super(),this.tone=`neutral`,this.label=``}render(){let e=this.icon===void 0||this.icon===``?gr[this.tone]:this.icon;return g`<span class="pill ${this.tone}">${x(e)}<span>${this.label}</span></span>`}});var w=e=>typeof e==`object`&&!!e&&!Array.isArray(e),T=e=>typeof e==`string`,_r=e=>Array.isArray(e)?e.filter(w):[],ei=e=>_r(e).filter(e=>T(e.id)),ti=(e,t=``)=>T(e)?e:t,E=e=>T(e)?e:null,ni=e=>typeof e==`number`&&Number.isFinite(e)?e:0,ri=e=>e===!0;function ii(e){return{...e,reason:E(e.reason),text:E(e.text),eta:E(e.eta),params:w(e.params)?e.params:{}}}var ai=new Set([`on`,`switched_off`,`overload_only`]);function oi(e){let t=e.enabled!==!1,n=typeof e.state==`string`&&ai.has(e.state)?e.state:t?`on`:`overload_only`;return{...e,level:ni(e.level),enabled:t,state:n}}function si(e){let t=e.voltage_v,n=typeof t==`number`&&Number.isFinite(t)?t:null;return{...e,voltage_v:n}}var ci=e=>typeof e==`number`&&Number.isFinite(e)?e:null;function li(e){return w(e)?{...e,cap_a:ci(e.cap_a),target_pct:ci(e.target_pct),target_a:ci(e.target_a),target_w:ci(e.target_w),limit_kind:e.limit_kind===`inverter`?`inverter`:`breaker`,binding:e.binding===`w`||e.binding===`a`?e.binding:null}:null}function ui(e){if(!w(e))return null;let t=e.state;return t!==`sensor`&&t!==`number`&&t!==`entered`&&t!==`none`&&t!==`unknown`?null:{state:t,entity_id:E(e.entity_id),entity_name:E(e.entity_name)}}function di(e){let t=_r(e.why).filter(e=>T(e.key)&&T(e.result)).map(ii);return{...e,why:t,tier_level:ni(e.tier_level),entity_id:E(e.entity_id),reason_text:E(e.reason_text),eta:E(e.eta),override_mode:E(e.override_mode),override_until:E(e.override_until),override_entity_id:E(e.override_entity_id),override_allowed:e.override_allowed===!0,override_options:_r(e.override_options).flatMap(fi)}}function fi(e){let t=e.kind;return!T(e.option)||t!==`automatic`&&t!==`keep_on`&&t!==`keep_off`?[]:[{option:e.option,kind:t,minutes:typeof e.minutes==`number`?e.minutes:null}]}function pi(e){return{...e,entity_id:E(e.entity_id)}}function mi(e){var t,n;let r=w(e)?e:{};return{...r,supply:(t=r.supply,n=w(t)?t:{},{state:ti(n.state,`undetermined`),source:ti(n.source),candidates:Array.isArray(n.candidates)?n.candidates.filter(T):[],evidence:ti(n.evidence)}),sources:ei(r.sources).map(si),generators:ei(r.generators).map(pi),active_headroom:li(r.active_headroom),battery_limit:ui(r.battery_limit),tiers:ei(r.tiers).map(oi),loads:ei(r.loads).map(di),shed_level:ni(r.shed_level),overload:ri(r.overload),monitor_only:ri(r.monitor_only),release_active:ri(r.release_active),paused_open_ended:ri(r.paused_open_ended)}}function hi(e){return{...e,reason_params:w(e.reason_params)?e.reason_params:{},reason_text:T(e.reason_text)?e.reason_text:e.text}}async function gi(e){return _r((await e.callWS({type:`load_shedder/admin/sites`})).sites).filter(e=>T(e.entry_id)&&T(e.name))}function _i(e,t,n){return e.connection.subscribeMessage(e=>n(w(e)&&e.removed===!0?{removed:!0}:mi(e)),{type:`load_shedder/admin/subscribe_overview`,entry_id:t},{resubscribe:!1})}function ea(e,t,n){return e.connection.subscribeMessage(e=>{var t,r;return n((t=w(e)?e:{},r={records:_r(t.records).filter(e=>typeof e.seq==`number`&&T(e.text)).map(hi)},t.reset===!0&&(r.reset=!0),t.removed===!0&&(r.removed=!0),r))},{type:`load_shedder/admin/subscribe_trace`,entry_id:t},{resubscribe:!1})}function ta(e,t){return e.callWS({type:`load_shedder/admin/export`,entry_id:t})}function na(e,t){return e.callWS({type:`load_shedder/admin/config/get`,entry_id:t})}function ra(e,t,n){return e.callWS({type:`load_shedder/admin/config/validate`,entry_id:t,changes:n})}function ia(e,t,n,r){return e.callWS({type:`load_shedder/admin/config/save`,entry_id:t,changes:n,base_revision:r})}var aa=e=>Array.isArray(e)?e.filter(T):[];function oa(e){if(!T(e.code))return;let t={code:e.code};return T(e.site)&&(t.site=e.site),Array.isArray(e.ids)&&(t.ids=aa(e.ids)),Array.isArray(e.entity_ids)&&(t.entity_ids=aa(e.entity_ids)),t}function sa(e){return _r(e).filter(e=>T(e.id)&&T(e.type)&&T(e.title)).map(e=>{let t={id:e.id,type:e.type,title:e.title};return Array.isArray(e.keys)&&(t.keys=aa(e.keys)),t})}function ca(e){let t=w(e)?e:{},n=w(t.diff)?t.diff:{};return{revision:T(t.revision)?t.revision:``,blockers:_r(t.blockers).flatMap(e=>oa(e)??[]),errors:w(t.errors)?t.errors:{},error_limits:w(t.error_limits)?t.error_limits:{},diff:{added:sa(n.added),changed:sa(n.changed),removed:sa(n.removed),options:aa(n.options)}}}async function la(e,t,n,r,i){let a={type:`load_shedder/admin/config/import`,entry_id:t,document:n,dry_run:r};i!==void 0&&(a.base_revision=i);let o=await e.callWS(a);if(r)return ca(o);let s=w(o)?o:{};if(s.saved===!0)return{saved:!0,revision:T(s.revision)?s.revision:``};let c=ca(s);return{saved:!1,blockers:c.blockers,errors:c.errors,error_limits:c.error_limits}}async function ua(e,t){return(await e.callWS({type:`load_shedder/admin/live_values`,entities:t})).values??[]}function da(e,t,n){return e.callWS({type:`load_shedder/admin/config/suggest_load`,entry_id:t,...n})}function fa(e){return typeof e==`object`&&!!e&&`errors`in e&&`sensor`in e}function pa(e,t,n){return e.callWS({type:`load_shedder/admin/config/suggest_source`,entry_id:t,kind:n})}function ma(e,t,n){return e.callWS({type:`load_shedder/admin/config/suggest_inverter`,entry_id:t,entity_ids:n})}function ha(e,t,n){return e.callWS({type:`load_shedder/admin/config/infer_source`,entry_id:t,...n})}function ga(e,t,n){return e.callWS({type:`load_shedder/admin/config/infer_group`,entry_id:t,...n})}async function _a(e,t){try{let n=(await e.callWS({type:`config_entries/get_single`,entry_id:t})).config_entry?.state;return T(n)?n:null}catch{return null}}function eo(e){return w(e)&&T(e.code)?e.code:void 0}var to={en:`en`,ar:`ar-u-nu-arab`,fr:`fr`};function no(e){return e.replace(/[٠-٩۰-۹]/g,e=>{let t=e.charCodeAt(0);return String(t>=1776?t-1776:t-1632)})}var ro=/^[+-]?\d{1,3}(,\d{3})+(\.\d*)?$/;function io(e,t){let n=no(e).replace(/[\s\u00a0\u202f\u061c\u200e\u200f]/g,``);if(n===``)return null;if(n=n.replace(/\u2212/g,`-`),t===`en`){if(n.includes(`,`)){if(!ro.test(n))return`invalid`;n=n.replace(/,/g,``)}n=n.replace(/\u066b/g,`.`).replace(/\u066c/g,``)}else n=n.replace(/\u066c/g,``).replace(/[\u066b,]/g,`.`);if(!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(n))return`invalid`;let r=Number(n);return Number.isFinite(r)?r:`invalid`}function ao(e,t){return new Intl.NumberFormat(to[t],{useGrouping:!1,maximumFractionDigits:6}).format(e)}function oo(e,t){let n=no(e).replace(/[\s  ؜‎‏]/g,``);if(n===``)return null;let r=/^(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?$/.exec(n);if(r===null)return`invalid`;let[i,a,o]=[Number(r[1]),Number(r[2]),Number(r[3]??0)];if(i>23||a>59||o>59)return`invalid`;let s=e=>String(e).padStart(2,`0`);return`${s(i)}:${s(a)}:${s(o)}`}function so(e,t){if(typeof e!=`string`)return``;let n=/^(\d{2}):(\d{2})/.exec(e);if(n===null)return``;let r=new Intl.NumberFormat(to[t],{useGrouping:!1,minimumIntegerDigits:2});return`${r.format(Number(n[1]))}:${r.format(Number(n[2]))}`}function D(e,t,n,r){if(t===`out_of_range`&&n!==void 0&&r!==void 0){let t=r.scale??1,i=r.unit??n.unit;return e(n.max===void 0?`admin.error.out_of_range_min`:`admin.error.out_of_range_between`,{min:ao(n.min/t,r.lang),max:ao((n.max??0)/t,r.lang),unit:i===void 0||i===``?``:` ${i}`})}let i=`admin.error.${t}`,a=e(i);return a===i?e(`admin.error.unknown`,{code:t}):a}function co(e){return e.errorKeys??[e.key,e.key.split(`.`)[0]??e.key]}function lo(e,t){let n=new Map,r=[];for(let[i,a]of Object.entries(e)){let e=t.findIndex(e=>e.visible&&e.errorKeys.includes(i));e===-1||n.has(e)?r.push({key:i,code:a}):n.set(e,{key:i,code:a})}return{byField:n,top:r}}var uo=new Set([`monitor_only`,`group_id`]),fo=[[`source`,`sources`],[`input_group`,`input_groups`],[`tier`,`tiers`],[`load`,`loads`]];function O(e,t){return fo.find(([,n])=>t in e.working[n])?.[1]}function po(e){return{stored:e,working:{options:structuredClone(e.options),sources:structuredClone(e.sources),input_groups:structuredClone(e.input_groups),tiers:structuredClone(e.tiers),loads:structuredClone(e.loads)},added:{},removed:new Set,removalSets:{},addedWith:{}}}function k(e){return e===``||e==null||Array.isArray(e)&&e.length===0}function mo(e,t){if(e===t)return!0;if(Array.isArray(e)||Array.isArray(t))return Array.isArray(e)&&Array.isArray(t)&&e.length===t.length&&e.every((e,n)=>mo(e,t[n]));if(typeof e==`object`&&typeof t==`object`&&e!==null&&t!==null){let n=e,r=t,i=Object.keys(n);return i.length===Object.keys(r).length&&i.every(e=>e in r&&mo(n[e],r[e]))}return!1}var ho=e=>typeof e==`object`&&!!e&&!Array.isArray(e),go=`evidence:`;function _o(e){let t=e.evidence;return Array.isArray(t)?t:[]}function A(e,t){let[n,r]=t.split(`.`,2);if(r===void 0)return e[t];let i=n??``;if(i.startsWith(go)){let t=i.slice(9),n=_o(e).find(e=>ho(e)&&e.role===t);return n===void 0?void 0:n[r]}let a=e[i];return ho(a)?a[r]:void 0}function es(e,t,n,r){let i=[..._o(e)],a=i.findIndex(e=>ho(e)&&e.role===t);if(k(r)&&a<0)return e;if(k(r)&&n===`entity_id`)i.splice(a,1);else if(a<0)i.push({role:t,[n]:r});else{let e={...i[a]};k(r)?delete e[n]:e[n]=r,i[a]=e}let o={...e};return i.length===0?delete o.evidence:o.evidence=i,o}function j(e,t,n){let[r,i]=t.split(`.`,2),a=r??``;if(i!==void 0&&a.startsWith(go))return es(e,a.slice(9),i,n);let o={...e};if(i===void 0)return k(n)?delete o[t]:o[t]=n,o;let s=ho(o[a])?{...o[a]}:{};return k(n)?delete s[i]:s[i]=n,Object.keys(s).length===0?delete o[a]:o[a]=s,o}var ts=[`flow`,`voltage`,`battery`];function ns(e,t){if(e!==`source`)return t;let n=[],r=new Set;for(let e of t){let[t,i]=e.key.split(`.`,2),a;e.key.startsWith(go)?a=`evidence`:i!==void 0&&ts.includes(t??``)&&(a=t),a===void 0?n.push(e):r.has(a)||(r.add(a),n.push({key:a}))}return n}function rs(e,t){return(e===void 0?void 0:A(e,t.key))??t.default}var is=e=>e.filter(e=>!uo.has(e.key));function as(e,t,n,r){if(!k(n.name))return n;if(t===`load`&&typeof n.entity_id==`string`)return{...n,name:r(n.entity_id)};if(t===`input_group`&&Array.isArray(n.members)&&n.members.length>0){let t=e=>typeof e==`string`&&e.trim()!==``,r=n.members.map(n=>{let r=e.working.sources[String(n)]?.name,i=e.stored.sources[String(n)]?.name;return t(r)?r:t(i)?i:String(n)});return{...n,name:r.join(` / `)}}return n}function os(e,t){let n={};for(let r of is(e)){let e=A(t,r.key);k(e)||(n=j(n,r.key,e))}return n}function ss(e,t,n){let r={},i=[];for(let a of is(e)){let e=A(n,a.key),o=rs(t,a);if(k(e)){if(a.clearable===!1)continue;k(t===void 0?void 0:A(t,a.key))||i.push(a.key)}else mo(e,o)||(r[a.key]=e)}return{set:r,unset:i}}function cs(e,t,n){let r=[],i=[],a=[];for(let[o,s]of fo){for(let[a,c]of Object.entries(e.working[s])){if(e.removed.has(a))continue;let l=as(e,o,c,n);if(a in e.added){let e=os(t(o,l),l);o===`source`&&typeof l.kind==`string`&&(e.kind=l.kind),r.push({op:`add`,type:o,id:a,data:e});continue}let{set:u,unset:d}=ss(t(o,l),e.stored[s][a],l);(Object.keys(u).length>0||d.length>0)&&i.push({op:`update`,id:a,set:u,unset:d})}for(let t of Object.keys(e.stored[s]))e.removed.has(t)&&a.push({op:`remove`,id:t})}let o={items:[...r,...i,...a]},s=ss(t(`options`,e.working.options),e.stored.options,e.working.options);return(Object.keys(s.set).length>0||s.unset.length>0)&&(o.options=s),o}var ls=`0123456789ABCDEFGHJKMNPQRSTVWXYZ`;function M(){let e=Date.now(),t=``;for(let n=0;n<10;n++)t=ls.charAt(e%32)+t,e=Math.floor(e/32);let n=crypto.getRandomValues(new Uint8Array(16)),r=``;for(let e of n)r+=ls.charAt(e&31);return t+r}var N={band_max:{"%":100,V:1e3},error_codes:`action_required.allowed_sources_required.band_hysteresis.band_incomplete.battery_exists.battery_level_required.cap_required.entity_in_use.evidence_required.hold_needs_switch.house_load_entity_required.invalid_duration.invalid_format.invalid_position_map.invalid_state_map.level_in_use.member_in_other_group.members_required.min_v_above_nominal.name_required.not_power_sensor.out_of_range.preferred_required.preset_needs_percent.rated_required.role_taken.sensor_unusable.threshold_required.tier_missing.tolerant_incomplete.value_required`.split(`.`),input_group:{"input_present.entity_id":{domains:[`sensor`,`binary_sensor`]},"input_present.max_age_s":{default:120,max:86400,min:1,step:1,unit:`s`},"input_present.on_states":{default:[`on`]},"input_present.threshold":{max:1e6,min:0,step:`any`},members:{multiple:!0},mode:{choices:[`manual`,`ats`],default:`manual`},name:{},"position.entity_id":{domains:[`sensor`,`select`,`binary_sensor`]},preferred:{}},load:{current_entity:{device_class:[`current`],domains:[`sensor`]},entity_id:{domains:[`switch`,`input_boolean`,`light`,`fan`,`humidifier`,`climate`,`water_heater`,`number`,`input_number`,`select`,`input_select`]},min_off_s:{max:86400,min:0,step:1,unit:`s`},min_on_s:{max:86400,min:0,step:1,unit:`s`},name:{},order:{max:9999,min:1,step:1},override_allowed:{default:!0},power_entity:{device_class:[`power`],domains:[`sensor`]},rated_w:{max:1e6,min:0,step:`any`,unit:`W`},related_entities:{default:[],multiple:!0},surge_factor:{max:20,min:1,step:`any`},tier_id:{}},load_defaults_by_domain:{climate:{min_off_s:300,min_on_s:0,override_allowed:!0,surge_factor:3},fan:{min_off_s:0,min_on_s:0,override_allowed:!0,surge_factor:1},humidifier:{min_off_s:0,min_on_s:0,override_allowed:!0,surge_factor:3},input_boolean:{min_off_s:0,min_on_s:0,override_allowed:!0,surge_factor:1},input_number:{min_off_s:0,min_on_s:0,override_allowed:!0,surge_factor:1},input_select:{min_off_s:0,min_on_s:0,override_allowed:!0,surge_factor:1},light:{min_off_s:0,min_on_s:0,override_allowed:!0,surge_factor:1},number:{min_off_s:0,min_on_s:0,override_allowed:!0,surge_factor:1},select:{min_off_s:0,min_on_s:0,override_allowed:!0,surge_factor:1},switch:{min_off_s:0,min_on_s:0,override_allowed:!0,surge_factor:1},water_heater:{min_off_s:300,min_on_s:0,override_allowed:!0,surge_factor:1}},nominal_v_by_country:{CA:120,JP:100,LB:220,MX:120,TW:110,US:120},nominal_v_default:230,options:{battery_floor_pct:{default:20,max:100,min:0,step:1,unit:`%`},"house_load.entity_id":{domains:[`sensor`]},"house_load.mode":{choices:[`none`,`measured`,`derived`,`sum_of_loads`],default:`none`},margin_w:{default:0,max:1e5,min:0,step:1,unit:`W`},monitor_only:{default:!0},nominal_v:{max:500,min:50,step:1,unit:`V`},notify_rate_limit_s:{default:3600,max:86400,min:0,step:1,unit:`s`},notify_targets:{default:[],domains:[`notify`],multiple:!0},override_durations_min:{choices:[`15`,`30`,`60`,`120`,`240`],default:[60,120],multiple:!0},pause_durations_min:{choices:[`15`,`30`,`60`,`120`,`240`],default:[60,120],multiple:!0},restore_gap_s:{default:30,max:3600,min:0,step:1,unit:`s`},settle_s:{default:5,max:600,min:0,step:1,unit:`s`},slow_sensor_warn_s:{default:5,max:600,min:1,step:1,unit:`s`}},presets:{aggressive:[45,60],balanced:[35,50],conservative:[25,40]},source:{"battery.capacity_kwh":{max:1e5,min:.1,step:`any`,unit:`kWh`},"battery.inverter_limit_entity":{device_class:[`power`],domains:[`sensor`]},"battery.inverter_limit_w":{max:1e7,min:1,step:`any`,unit:`W`},"battery.inverter_output_entity":{device_class:[`power`],domains:[`sensor`]},"battery.power_sign":{choices:[1,-1],default:1},"cap.inverter_enforced":{default:!1},"cap.inverter_limit_entity":{domains:[`number`,`sensor`]},"cap.max_current_a":{max:1e4,min:.1,step:`any`,unit:`A`},"cap.max_power_w":{max:1e7,min:1,step:`any`,unit:`W`},"cap.profile":{choices:[`strict`,`tolerant`],default:`strict`},"cap.target_pct":{default:90,max:100,min:1,step:1,unit:`%`},"cap.tolerant_duration_s":{max:86400,min:1,step:`any`,unit:`s`},"cap.tolerant_over_pct":{max:100,min:1,step:`any`,unit:`%`},"evidence:hint.entity_id":{domains:[`sensor`,`select`,`binary_sensor`]},"evidence:line_live.max_age_s":{default:120,max:86400,min:1,step:1,unit:`s`},"evidence:line_live.on_states":{default:[`on`]},"evidence:line_live.threshold":{max:1e6,min:0,step:`any`},"flow.max_age_s":{default:120,max:86400,min:1,step:1,unit:`s`},"flow.sign":{choices:[1,-1],default:1},"flow.threshold":{max:1e6,min:0,step:`any`},"generator.cooldown_s":{default:180,max:604800,min:0,step:1,unit:`s`},"generator.fail_start_s":{default:90,max:604800,min:0,step:1,unit:`s`},"generator.fail_stop_s":{default:300,max:604800,min:0,step:1,unit:`s`},"generator.household_may_start":{default:!1},"generator.max_run_s":{max:604800,min:0,step:1,unit:`s`},"generator.min_run_s":{default:1800,max:604800,min:0,step:1,unit:`s`},"generator.output_entity":{domains:[`switch`,`input_boolean`,`button`,`input_button`,`script`]},"generator.output_mode":{choices:[`hold`,`pulse`],default:`hold`},"generator.quiet_end":{},"generator.quiet_start":{},"generator.quiet_start_load_above_w":{max:1e7,min:0,step:`any`,unit:`W`},"generator.quiet_start_soc_below":{max:100,min:0,step:`any`,unit:`%`},"generator.rest_s":{default:0,max:604800,min:0,step:1,unit:`s`},"generator.start_load_above_w":{max:1e7,min:0,step:`any`,unit:`W`},"generator.start_permission_entity":{domains:[`binary_sensor`,`input_boolean`,`switch`]},"generator.start_soc_below":{max:100,min:0,step:`any`,unit:`%`},"generator.starting":{domains:[`sensor`,`select`,`binary_sensor`]},"generator.stop_load_below_w":{max:1e7,min:0,step:`any`,unit:`W`},"generator.stop_soc_above":{max:100,min:0,step:`any`,unit:`%`},"generator.stop_when_source_available":{},"generator.warmup_s":{default:60,max:604800,min:0,step:1,unit:`s`},name:{},sensors:{domains:[`sensor`,`binary_sensor`,`select`],multiple:!0},"voltage.min_v":{max:500,min:10,step:`any`,unit:`V`},"voltage.nominal_v":{max:500,min:50,step:`any`,unit:`V`},"voltage.pf_estimate":{default:.85,max:1,min:.1,step:.01}},tier:{allowed_sources:{multiple:!0},band_applies_on:{default:[`battery`],multiple:!0},level:{max:999,min:1,step:1},name:{},permission_entity:{domains:[`binary_sensor`,`input_boolean`,`schedule`]},preset:{choices:[`none`,`conservative`,`balanced`,`aggressive`]},restore_above:{max:100,min:0,step:`any`,unit:`%`},shed_below:{max:100,min:0,step:`any`,unit:`%`},stale_policy:{choices:[`hold`,`shed`],default:`hold`},surplus_min_w:{max:1e6,min:0,step:`any`,unit:`W`}}},us=`load_shedder`,ds=50,fs=/[ً-ٰٟـ]/g;function ps(e){return e.replace(fs,``).toLowerCase()}function ms(e,t){let n=e.states[t];if(n===void 0)return t;let r=n.attributes.friendly_name;return typeof r==`string`&&r.trim()!==``?r:t.split(`.`).slice(1).join(`.`).replaceAll(`_`,` `)}function hs(e,t){let n=t.device_class===void 0?void 0:[t.device_class].flat();return Object.values(e.states).filter(r=>{let i=r.entity_id;if(e.entities[i]?.platform===us||t.domains!==void 0&&!t.domains.includes(i.split(`.`)[0]??``))return!1;if(n!==void 0){let e=r.attributes.device_class;if(typeof e!=`string`||!n.includes(e))return!1}if(t.units!==void 0){let e=r.attributes.unit_of_measurement;if(typeof e!=`string`||!t.units.includes(e))return!1}return!0})}function gs(e){let t=e.attributes.friendly_name;return typeof t==`string`&&t.trim()!==``?t:e.entity_id.split(`.`).slice(1).join(`.`).replaceAll(`_`,` `)}function _s(e,t,n=ds,r){let i=ps(t.trim()),a=e.filter(e=>{if(i===``)return!0;let t=e.attributes.friendly_name;return ps(`${typeof t==`string`?t:``} ${e.entity_id}`).includes(i)}),o=new Intl.Collator(r);return a.sort((e,t)=>o.compare(gs(e),gs(t))||e.entity_id.localeCompare(t.entity_id)),{matches:a.slice(0,n),more:a.length>n}}var ec=0;b(`ls-admin-entity-picker`,class extends v{static{this.properties={hass:{attribute:!1},filter:{attribute:!1},multiple:{type:Boolean},value:{attribute:!1},usedBy:{attribute:!1},label:{type:String},error:{type:String},t:{attribute:!1},lang:{type:String},disabled:{type:Boolean},help:{type:String},secondary:{type:String},display:{type:String},labelHidden:{type:Boolean},valueText:{attribute:!1},roleText:{attribute:!1},addLabel:{type:String},adding:{state:!0},editing:{state:!0},open:{state:!0},query:{state:!0},active:{state:!0}}}static{this.styles=[...C,o`
      .ls-field {
        display: flex;
        flex-direction: column;
        gap: 4px;
        min-inline-size: 0;
        padding-block: 4px;
      }
      .ls-field-label {
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small, 0.875rem);
        font-weight: 500;
        overflow-wrap: anywhere;
      }
      .ls-sr {
        position: absolute;
        inline-size: 1px;
        block-size: 1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
      }
      .ls-help {
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small, 0.875rem);
        overflow-wrap: anywhere;
      }
      .ls-box {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        box-sizing: border-box;
        inline-size: 100%;
        min-block-size: 48px;
        padding-inline: 8px;
        font: inherit;
        color: var(--ls-text);
        text-align: start;
        background: var(--ls-surface);
        border: 1px solid var(--ls-divider);
        border-radius: var(--ls-radius);
        cursor: pointer;
      }
      .ls-box[aria-invalid="true"] {
        border: 2px solid var(--ls-error);
      }
      .ls-box:focus-visible {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
      .ls-combo {
        position: relative;
      }
      input {
        box-sizing: border-box;
        min-block-size: 48px;
        min-inline-size: 0;
        inline-size: 100%;
        padding-inline: 8px;
        font: inherit;
        color: var(--ls-text);
        background: var(--ls-surface);
        border: 1px solid var(--ls-divider);
        border-radius: var(--ls-radius);
      }
      input[aria-invalid="true"] {
        border: 2px solid var(--ls-error);
      }
      input:focus-visible,
      .ls-chip button:focus-visible {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
      .ls-listbox {
        position: absolute;
        inset-inline: 0;
        z-index: 2;
        max-block-size: 320px;
        overflow-y: auto;
        margin-block-start: 2px;
        background: var(--ls-surface);
        border: 1px solid var(--ls-divider);
        border-radius: var(--ls-radius);
      }
      .ls-option {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        column-gap: 8px;
        min-block-size: 48px;
        padding-block: 4px;
        padding-inline: 12px;
        cursor: pointer;
        overflow-wrap: anywhere;
      }
      .ls-option.ls-active {
        outline: 2px solid var(--ls-accent);
        outline-offset: -2px;
      }
      .ls-note {
        padding-block: 8px;
        padding-inline: 12px;
        color: var(--ls-text-secondary);
      }
      .ls-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }
      .ls-add {
        align-self: flex-start;
      }
      .ls-chip {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        box-sizing: border-box;
        max-inline-size: 100%;
        min-inline-size: 0;
        min-block-size: 48px;
        padding-inline-start: 12px;
        border: 1px solid var(--ls-divider);
        border-radius: 24px;
      }
      .ls-chip-value {
        white-space: nowrap;
      }
      .ls-chip-text {
        flex: 1 1 auto;
        min-inline-size: 0;
        overflow-wrap: anywhere;
      }
      .ls-chip button {
        flex: none;
        min-inline-size: 48px;
        min-block-size: 48px;
        border: none;
      }
      .ls-missing {
        color: var(--ls-error);
        font-weight: 600;
      }
      .ls-error {
        display: flex;
        gap: 6px;
        align-items: center;
        color: var(--ls-error);
        font-weight: 600;
        overflow-wrap: anywhere;
      }
    `]}constructor(){super(),this.uid=`ls-picker-${ec++}`,this.refocusBox=!1,this.refocusAdd=!1,this.filter={},this.multiple=!1,this.value=null,this.usedBy={},this.label=``,this.error=``,this.t=e=>e,this.lang=`en`,this.disabled=!1,this.help=``,this.secondary=``,this.display=``,this.labelHidden=!1,this.valueText={},this.roleText={},this.addLabel=``,this.adding=!1,this.editing=!1,this.open=!1,this.query=``,this.active=-1}updated(e){if(e.has(`editing`)&&this.editing&&(this.refocusBox=!1,this.renderRoot.querySelector(`input`)?.focus()),e.has(`adding`)&&this.adding&&(this.refocusAdd=!1,this.open=!0,this.renderRoot.querySelector(`input`)?.focus()),this.refocusAdd){let e=this.renderRoot.querySelector(`[data-add]`);e!==null&&(this.refocusAdd=!1,e.focus())}if(this.refocusBox){let e=this.renderRoot.querySelector(`[data-box]`);e!==null&&(this.refocusBox=!1,e.focus())}!e.has(`active`)||!this.open||this.active<0||this.renderRoot.querySelector(`#${this.uid}-opt-${this.active}`)?.scrollIntoView({block:`nearest`})}chosen(){return Array.isArray(this.value)?this.value:typeof this.value==`string`&&this.value!==``?[this.value]:[]}shown(){return this.open?_s(hs(this.hass,this.filter),this.query,void 0,this.lang):{matches:[],more:!1}}emit(e){y(this,`ls-field-change`,{value:e})}close(e=!1){e&&(this.multiple?this.refocusAdd=!0:this.refocusBox=!0),this.editing=!1,this.adding=!1,this.open=!1,this.query=``,this.active=-1}pick(e){if(this.multiple){let t=this.chosen();this.emit(t.includes(e)?t.filter(t=>t!==e):[...t,e])}else this.emit(e);this.close(!0)}removeId(e){this.emit(this.multiple?this.chosen().filter(t=>t!==e):null),!this.multiple&&this.display===`chip`&&(this.editing=!0,this.open=!0)}onInput(e){this.query=e.target.value,this.open=!0,this.active=-1}onKey(e){let t=this.shown().matches.length;switch(e.key){case`ArrowDown`:case`ArrowUp`:{if(e.preventDefault(),!this.open){this.open=!0;return}if(t===0)return;let n=e.key===`ArrowDown`?1:-1;this.active=this.active<0?n===1?0:t-1:Math.min(t-1,Math.max(0,this.active+n));return}case`Home`:case`End`:if(!this.open||t===0)return;e.preventDefault(),this.active=e.key===`Home`?0:t-1;return;case`Enter`:{if(!this.open)return;e.preventDefault();let t=this.shown().matches[this.active];t!==void 0&&this.pick(t.entity_id);return}case`Escape`:if(!this.open)return;e.preventDefault(),e.stopPropagation(),this.close(!0)}}onBlur(){this.close(),y(this,`ls-field-blur`,void 0)}get searching(){return!this.multiple||this.adding}showsBox(e){return!this.multiple&&!this.editing&&!(this.display===`chip`&&e.length>0)}chipShown(e){return!this.multiple&&this.display===`chip`&&!this.editing&&e.length>0}describedBy(e){let t=[this.help===``?``:`${this.uid}-help`,this.error===``?``:e].filter(e=>e!==``);return t.length===0?void 0:t.join(` `)}renderBox(e,t){let n=e!==null&&this.hass.states[e]!==void 0;return g`<button
        type="button"
        id="${this.uid}-box"
        class="ls-box"
        data-box
        aria-haspopup="listbox"
        aria-expanded="false"
        aria-labelledby="${this.uid}-label ${this.uid}-value"
        aria-invalid=${this.error===``?_:`true`}
        aria-describedby=${this.describedBy(t)??_}
        ?disabled=${this.disabled}
        @click=${()=>{this.editing=!0,this.open=!0}}
      >
        ${e===null?g`<span id="${this.uid}-value" class="ls-secondary" data-placeholder
                >${this.t(`admin.picker.choose`)}</span
              >`:n?g`<span id="${this.uid}-value">${ms(this.hass,e)}</span>`:g`<span id="${this.uid}-value"><bdi>${e}</bdi></span>
                  <span class="ls-missing">⚠ ${this.t(`admin.picker.missing`)}</span>`}
        <span aria-hidden="true">▾</span>
      </button>
      ${this.secondary===`entity_id`&&n&&e!==null?g`<bdi class="ls-secondary">${e}</bdi>`:_}`}renderChip(e){let t=this.hass.states[e]!==void 0,n=ms(this.hass,e),r=this.valueText[e],i=this.roleText[e],a=g`${t?g`<bdi>${n}</bdi>`:_}${r===void 0?_:g`${t?` · `:_}<bdi dir="ltr" class="ls-chip-value">${r}</bdi>`}${i===void 0?_:g` · ${i}`}`;return g`<span class="ls-chip"
      ><span class="ls-chip-text"
        >${t?g`${a}${r===void 0?g` <bdi class="ls-secondary">${e}</bdi>`:_}`:g`<bdi>${e}</bdi> <span class="ls-missing">⚠ ${this.t(`admin.picker.missing`)}</span>${r===void 0?_:g` <span dir="ltr" class="ls-chip-value">· ${r}</span>`}`}</span
      ><button
        type="button"
        aria-label=${this.t(`admin.picker.remove`,{name:t?n:e})}
        ?disabled=${this.disabled}
        @click=${()=>this.removeId(e)}
      >
        ✕
      </button></span
    >`}renderOption(e,t,n){let r=e.entity_id,i=this.usedBy[r],a=e.attributes.unit_of_measurement,o=`${e.state}${typeof a==`string`&&a!==``?` ${a}`:``}`,s=n.includes(r),c=this.multiple?s:t===this.active;return g`<div
      id="${this.uid}-opt-${t}"
      class="ls-option ${t===this.active?`ls-active`:``}"
      role="option"
      aria-selected=${c?`true`:`false`}
      @click=${()=>this.pick(r)}
    >
      ${s?g`<span aria-hidden="true">✓</span>`:_}
      <span>${ms(this.hass,r)}</span>
      <bdi class="ls-secondary">${r}</bdi>
      <span class="ls-secondary" dir="ltr">${o}</span>
      ${i===void 0?_:g`<span class="ls-secondary">${this.t(`admin.picker.used_by`,{name:i})}</span>`}
    </div>`}renderCombo(e,t,n,r,i){return g`
      <div
        class="ls-combo"
        ?hidden=${this.showsBox(e)||this.display===`chip`&&!this.editing&&e.length>0}
      >
        <input
          id=${this.uid}
          type="text"
          role="combobox"
          autocomplete="off"
          aria-autocomplete="list"
          aria-expanded=${this.open?`true`:`false`}
          aria-controls=${r}
          aria-activedescendant=${this.open&&this.active>=0?`${this.uid}-opt-${this.active}`:_}
          aria-invalid=${this.error===``?_:`true`}
          aria-describedby=${this.describedBy(i)??_}
          placeholder=${this.t(`admin.picker.search`)}
          .value=${this.query}
          ?disabled=${this.disabled}
          @input=${this.onInput}
          @keydown=${this.onKey}
          @click=${()=>this.open=!0}
          @blur=${this.onBlur}
        />
        <div
          id=${r}
          class="ls-listbox"
          role="listbox"
          aria-label=${this.label}
          aria-multiselectable=${this.multiple?`true`:_}
          ?hidden=${!this.open}
          @mousedown=${e=>e.preventDefault()}
        >
          ${t.map((t,n)=>this.renderOption(t,n,e))}
          ${this.open&&t.length===0?g`<div class="ls-note">${this.t(`admin.picker.no_match`)}</div>`:_}
          ${n?g`<div class="ls-note">${this.t(`admin.picker.narrow`)}</div>`:_}
        </div>
      </div>
    `}render(){let e=this.chosen(),{matches:t,more:n}=this.shown(),r=`${this.uid}-list`,i=`${this.uid}-error`;return g`<div class="ls-field">
      <label
        id="${this.uid}-label"
        class="ls-field-label ${this.labelHidden?`ls-sr`:``}"
        for=${this.showsBox(e)?`${this.uid}-box`:this.searching&&!this.chipShown(e)?this.uid:_}
        >${this.label}</label
      >
      ${e.length===0||!this.multiple&&this.display!==`chip`?_:g`<div class="ls-chips" role="group" aria-labelledby="${this.uid}-label">${e.map(e=>this.renderChip(e))}</div>`}
      ${this.showsBox(e)?this.renderBox(e[0]??null,i):_}
      ${this.multiple&&!this.adding?g`<ls-button
              class="ls-add"
              data-add
              variant="outlined"
              .label=${this.addLabel===``?this.t(`admin.picker.add`):this.addLabel}
              ?disabled=${this.disabled}
              aria-describedby=${this.help===``?_:`${this.uid}-help`}
              @click=${()=>this.adding=!0}
            ></ls-button>`:_}
      ${this.searching?this.renderCombo(e,t,n,r,i):_}
      ${this.help===``?_:g`<div id="${this.uid}-help" class="ls-help">${this.help}</div>`}
      ${this.error===``?_:g`<div id=${i} class="ls-error" role="alert">
              <span aria-hidden="true">⚠</span><span>${this.error}</span>
            </div>`}
    </div>`}});var tc=50,nc=1e3;b(`ls-admin-live-value`,class extends v{static{this.properties={hass:{attribute:!1},entities:{attribute:!1},t:{attribute:!1},silent:{type:Boolean},values:{state:!0},failed:{state:!0}}}static{this.styles=[...C,o`
      li {
        padding-block: 4px;
        overflow-wrap: anywhere;
      }
    `]}constructor(){super(),this.seen={},this.lastCall={},this.seq={},this.waiting=new Set,this.entities=[],this.t=e=>e,this.silent=!1,this.values={},this.failed={}}disconnectedCallback(){super.disconnectedCallback(),clearTimeout(this.timer),this.timer=void 0}willUpdate(e){if(e.has(`entities`)){let t=new Map((e.get(`entities`)??[]).map(e=>[e.entity_id,e.sign??1])),n=new Map(this.entities.map(e=>[e.entity_id,e.sign??1])),r=e=>t.has(e)&&t.get(e)===n.get(e);this.values=Object.fromEntries(Object.entries(this.values).filter(([e])=>r(e))),this.failed=Object.fromEntries(Object.entries(this.failed).filter(([e])=>r(e)));for(let e of[...this.waiting])n.has(e)||this.waiting.delete(e);for(let e of Object.keys(this.seq))r(e)||(this.seq[e]=(this.seq[e]??0)+1);for(let e of n.keys())r(e)||this.waiting.add(e)}if(e.has(`hass`)&&this.hass!==void 0)for(let{entity_id:e}of this.entities)this.hass.states[e]!==this.seen[e]&&this.waiting.add(e);(e.has(`entities`)||e.has(`hass`))&&this.flushWaiting()}flushWaiting(){let e=Date.now(),t=[],n=1/0;for(let r of this.waiting){let i=(this.lastCall[r]??-1/0)+nc-e;i<=0?t.push(r):n=Math.min(n,i)}for(let e of t)this.waiting.delete(e);t.length>0&&this.request(t),clearTimeout(this.timer),this.timer=void 0,this.waiting.size>0&&(this.timer=setTimeout(()=>{this.timer=void 0,this.flushWaiting()},n))}request(e){if(this.hass===void 0)return;let t=Date.now(),n=[...new Set(e)],r=new Map(this.entities.map(e=>[e.entity_id,e.sign]));for(let e=0;e<n.length;e+=tc){let i=n.slice(e,e+tc),a=new Map;for(let e of i)this.lastCall[e]=t,this.seen[e]=this.hass.states[e],this.seq[e]=(this.seq[e]??0)+1,a.set(e,this.seq[e]);let o=i.map(e=>{let t=r.get(e);return t===void 0?{entity_id:e}:{entity_id:e,sign:t}}),s=e=>this.seq[e]===a.get(e);ua(this.hass,o).then(e=>{let t={...this.values},n={...this.failed},r=new Map(e.map(e=>[e.entity_id,e]));for(let e of i){if(!s(e))continue;let i=r.get(e);i===void 0?n[e]=!0:(t[e]=i,delete n[e])}this.values=t,this.failed=n},()=>{let e={...this.failed};for(let t of i)s(t)&&(e[t]=!0);this.failed=e})}}updated(e){this.silent&&(e.has(`values`)||e.has(`failed`))&&y(this,`ls-live-values`,{values:this.values,failed:this.failed})}render(){return this.silent||this.entities.length===0?_:g`<ul>
      ${this.entities.map(e=>{let t=e.entity_id;return g`<li><bdi>${t}</bdi> · ${this.failed[t]?g`<span>⚠ ${this.t(`admin.live.unavailable`)}</span>`:g`<span dir="ltr">${this.values[t]?.text??`…`}</span>`}</li>`})}
    </ul>`}});var rc=(e,t)=>{let n=t?.name;return typeof n==`string`&&n!==``?n:e},ic=e=>Array.isArray(e?.members)?e.members.map(String):[];function ac(e,t){let n=[];for(let r of ic(t)){let t=e.working.sources[r]?.kind;(t===`grid`||t===`generator`)&&n.push({id:r,kind:t})}return n}var oc=[`sensor`,`binary_sensor`];b(`ls-admin-group-input`,class extends v{static{this.properties={env:{attribute:!1},busy:{state:!0},failed:{state:!0}}}static{this.styles=[...C,o`
      :host {
        display: block;
      }
      .ls-status,
      .ls-error {
        padding-block: 4px;
        overflow-wrap: anywhere;
      }
      .ls-error {
        color: var(--ls-error);
      }
    `]}constructor(){super(),this.seq=0,this.busy=!1,this.failed=!1}willUpdate(e){e.has(`env`)&&this.env!==void 0&&this.lastReset!==this.env.resetKey&&(this.lastReset=this.env.resetKey,this.seq++,this.busy=!1,this.failed=!1)}get current(){let e=this.env.item.input_present,t=typeof e==`object`&&e?e.entity_id:null;return typeof t==`string`&&t!==``?t:null}stage(e){y(this,`ls-piece-update`,{key:`input_present`,value:e})}async onPick(e){e.stopPropagation();let t=++this.seq;this.busy=!1,this.failed=!1;let n=e.detail.value;if(typeof n!=`string`||n===``)return this.stage(null);let{env:r}=this;if(r.entryId!==void 0){this.busy=!0;try{let e=await ga(r.hass,r.entryId,{members:ac(r.draft,r.item),input_entity:n});if(t!==this.seq)return;if(this.busy=!1,e.input_present===null){this.failed=!0;return}this.stage(e.input_present)}catch{if(t!==this.seq)return;this.busy=!1,this.failed=!0}}}render(){let{env:e}=this;return e===void 0?_:g`<ls-admin-entity-picker
        .hass=${e.hass}
        .filter=${{domains:oc}}
        .usedBy=${e.usedBy??{}}
        .value=${this.current}
        .label=${e.t(`admin.field.input_group.input_present.entity_id`)}
        .error=${``}
        .t=${e.t}
        .lang=${e.lang}
        @ls-field-change=${this.onPick}
      ></ls-admin-entity-picker>
      <ls-admin-live-value
        .hass=${e.hass}
        .entities=${this.current===null?[]:[{entity_id:this.current}]}
        .t=${e.t}
      ></ls-admin-live-value>
      ${this.busy?g`<div class="ls-status" role="status">${e.t(`admin.settings.working`)}</div>`:_}
      ${this.failed?g`<div class="ls-error" role="alert">${D(e.t,`infer_failed`)}</div>`:_}`}});var P=e=>`⁨${e}⁩`,sc=e=>e.map(P).join(`, `);b(`ls-admin-state-map`,class extends v{static{this.properties={key:{type:String},label:{type:String},sensorName:{type:String},states:{attribute:!1},hass:{attribute:!1},entityId:{type:String},fetched:{state:!0},value:{attribute:!1},choices:{attribute:!1},t:{attribute:!1},lang:{type:String},disabled:{type:Boolean}}}static{this.styles=[...C,o`
      :host {
        display: block;
      }
      fieldset {
        margin: 0;
        padding: 0;
        border: none;
        min-inline-size: 0;
      }
      legend {
        padding: 0;
        font-weight: 600;
      }
      table {
        inline-size: 100%;
        border-collapse: collapse;
      }
      caption {
        padding-block-end: 8px;
        text-align: start;
        color: var(--ls-text-secondary);
      }
      caption strong {
        color: var(--ls-text);
      }
      tr {
        border-block-start: 1px solid var(--ls-divider);
      }
      th,
      td {
        padding-block: 4px;
        padding-inline: 4px 8px;
        text-align: start;
        font-weight: 400;
        overflow-wrap: anywhere;
      }
      td {
        inline-size: 60%;
      }
      .ls-help {
        margin: 8px 0 0;
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small, 0.875rem);
      }
      .ls-state {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        min-block-size: 48px;
      }
      .ls-state-name {
        flex: 1 1 8em;
        min-inline-size: 0;
        overflow-wrap: anywhere;
      }
      select {
        box-sizing: border-box;
        flex: 1 1 10em;
        min-block-size: 48px;
        min-inline-size: 0;
        padding-inline: 8px;
        font: inherit;
        color: var(--ls-text);
        background: var(--ls-surface);
        border: 1px solid var(--ls-divider);
        border-radius: var(--ls-radius);
      }
      select:focus-visible {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
    `]}constructor(){super(),this.asked=``,this.key=``,this.label=``,this.sensorName=``,this.states=[],this.hass=null,this.entityId=``,this.fetched=[],this.value={},this.choices=[],this.t=e=>e,this.lang=`en`,this.disabled=!1}get map(){return this.value??{}}get rows(){let e=Object.keys(this.map),t=[...this.states,...this.fetched].filter((t,n,r)=>!e.includes(t)&&r.indexOf(t)===n);return[...e,...t]}refetch(){let{hass:e,entityId:t}=this,n=e===null||t===``?``:`${t} ${Object.keys(this.map).join(`\0`)}`;if(n===this.asked)return;let r=n.split(`\0`)[0]!==this.asked.split(`\0`)[0];this.asked=n,r&&(this.fetched=[]),n!==``&&e!==null&&ua(e,[{entity_id:t,mapped:Object.keys(this.map)}]).then(e=>{this.entityId===t&&(this.fetched=e.find(e=>e.entity_id===t)?.states??[])}).catch(()=>void 0)}willUpdate(){this.refetch()}onChange(e,t){let n={};for(let r of this.rows){let i=r===e?t:this.map[r];i!==void 0&&i!==``&&(n[r]=i)}y(this,`ls-piece-update`,{key:this.key,value:Object.keys(n).length===0?null:n})}updated(){this.shadowRoot?.querySelectorAll(`select`).forEach(e=>{e.value=this.map[e.dataset.state??``]??``})}renderSelect(e){return g`<select
      data-state=${e}
      aria-label=${this.t(`admin.settings.state_map.state`,{state:e})}
      ?disabled=${this.disabled}
      @change=${t=>this.onChange(e,t.target.value)}
    >
      <option value="">${this.t(`admin.settings.state_map.unmapped`)}</option>
      ${this.choices.map(e=>g`<option value=${e.value}>${e.label}</option>`)}
    </select>`}renderTitle(){let[e=``,t=``]=this.t(`admin.settings.state_map.title`,{name:``}).split(``);return g`${e}<strong><bdi>${this.sensorName}</bdi></strong
      >${t}`}renderTable(){return g`<table>
        <caption>
          ${this.renderTitle()}
        </caption>
        ${this.rows.map(e=>g`<tr>
              <th scope="row"><bdi>${e}</bdi></th>
              <td>${this.renderSelect(e)}</td>
            </tr>`)}
      </table>
      <p class="ls-help">${this.t(`admin.settings.state_map.help`)}</p>`}render(){return this.sensorName===``?g`<fieldset>
      ${this.label===``?_:g`<legend>${this.label}</legend>`}
      ${this.rows.map(e=>g`<div class="ls-state">
            <span class="ls-state-name"><bdi>${e}</bdi></span>
            ${this.renderSelect(e)}
          </div>`)}
    </fieldset>`:this.renderTable()}});var cc=[`sensor`,`select`,`binary_sensor`],lc=e=>typeof e==`object`&&!!e&&!Array.isArray(e);b(`ls-admin-group-position`,class extends v{static{this.properties={env:{attribute:!1},states:{state:!0},busy:{state:!0},failed:{state:!0}}}static{this.styles=[...C,o`
      :host {
        display: block;
      }
      ls-admin-state-map {
        margin-block-start: 8px;
      }
      .ls-status,
      .ls-error {
        padding-block: 4px;
        overflow-wrap: anywhere;
      }
      .ls-error {
        color: var(--ls-error);
      }
    `]}constructor(){super(),this.seq=0,this.asked=null,this.states=null,this.busy=!1,this.failed=!1}willUpdate(e){e.has(`env`)&&this.env!==void 0&&this.lastReset!==this.env.resetKey&&(this.lastReset=this.env.resetKey,this.seq++,this.asked=null,this.states=null,this.busy=!1,this.failed=!1)}updated(e){if(!e.has(`env`)||this.env===void 0)return;let t=this.position===null?null:String(this.position.entity_id);t!==null&&t!==this.asked&&this.states?.entity!==t&&this.learn(t)}async learn(e){let{env:t}=this;if(t.entryId===void 0)return;this.asked=e;let n=++this.seq;try{let r=await ga(t.hass,t.entryId,{members:ac(t.draft,t.item),position_entity:e});if(n!==this.seq||r.position===null)return;this.states={entity:e,list:r.position.states}}catch{}}get position(){let e=this.env.item.position;return lc(e)&&typeof e.entity_id==`string`&&e.entity_id!==``?e:null}stage(e){y(this,`ls-piece-update`,{key:`position`,value:e})}async onPick(e){e.stopPropagation();let t=++this.seq;this.busy=!1,this.failed=!1;let n=e.detail.value;if(typeof n!=`string`||n===``)return this.states=null,this.stage(null);let{env:r}=this;if(r.entryId!==void 0){this.busy=!0;try{let e=await ga(r.hass,r.entryId,{members:ac(r.draft,r.item),position_entity:n});if(t!==this.seq)return;if(this.busy=!1,e.position===null){this.failed=!0;return}let{entity_id:i,states:a,map:o}=e.position;this.states={entity:i,list:a},this.stage({entity_id:i,role:`position`,...Object.keys(o).length===0?{}:{state_map:o}})}catch{if(t!==this.seq)return;this.busy=!1,this.failed=!0}}}onMap(e){e.stopPropagation();let t=this.position;if(t===null)return;let{state_map:n,...r}=t,i=e.detail.value;this.stage(lc(i)?{...r,state_map:i}:r)}render(){let{env:e}=this;if(e===void 0)return _;let t=this.position,n=t===null?null:String(t.entity_id),r=this.states!==null&&this.states.entity===n?this.states.list:[],i=lc(t?.state_map)?t.state_map:null,a=ic(e.item).map(t=>({value:t,label:P(rc(t,e.draft.working.sources[t]))}));return g`<ls-admin-entity-picker
        .hass=${e.hass}
        .filter=${{domains:cc}}
        .usedBy=${e.usedBy??{}}
        .value=${n}
        .label=${e.t(`admin.settings.position_sensor`)}
        .error=${``}
        .t=${e.t}
        .lang=${e.lang}
        @ls-field-change=${this.onPick}
      ></ls-admin-entity-picker>
      <ls-admin-live-value
        .hass=${e.hass}
        .entities=${n===null?[]:[{entity_id:n}]}
        .t=${e.t}
      ></ls-admin-live-value>
      ${this.busy?g`<div class="ls-status" role="status">${e.t(`admin.settings.working`)}</div>`:_}
      ${this.failed?g`<div class="ls-error" role="alert">${D(e.t,`infer_failed`)}</div>`:_}
      ${t===null?_:g`<ls-admin-state-map
              key="state_map"
              .label=${e.t(`admin.settings.position_map`)}
              .states=${r}
              .value=${i}
              .choices=${a}
              .t=${e.t}
              .lang=${e.lang}
              @ls-piece-update=${this.onMap}
            ></ls-admin-state-map>`}`}});function F(e){let t={};return e.min!==void 0&&(t.min=e.min),e.max!==void 0&&(t.max=e.max),e.step!==void 0&&(t.step=e.step),e.unit!==void 0&&(t.unit=e.unit),e.default!==void 0&&(t.default=e.default),t}function I(e){let t={};return e.domains!==void 0&&(t.domains=e.domains),e.device_class!==void 0&&(t.device_class=e.device_class),t}function uc(e,t){return t.map(t=>({value:t,label:`admin.field.choice.${e}.${t}`}))}var dc=N.input_group,fc=e=>`admin.field.input_group.${e}`,pc=e=>dc[e]??{},mc=(e,t)=>{let n=t?.name;return typeof n==`string`&&n!==``?n:e},hc=e=>Array.isArray(e.members)?e.members.map(String):[],gc=e=>{let{sources:t,input_groups:n}=e.draft.working,r=new Set(Object.entries(n).filter(([t])=>t!==e.id&&!e.draft.removed.has(t)).flatMap(([,e])=>hc(e))),i=new Set(hc(e.item));return Object.entries(t).filter(([t,n])=>i.has(t)?!0:!e.draft.removed.has(t)&&[`grid`,`generator`].includes(String(n.kind))&&!r.has(t)).map(([e,t])=>({value:e,label:mc(e,t)}))},_c=e=>hc(e.item).map(t=>({value:t,label:mc(t,e.draft.working.sources[t])})),el=e=>(t,n)=>A(n,e)!==void 0,tl=e=>t=>{t.stopPropagation(),e(t.detail.key,t.detail.value)},nl=`admin.settings.more.input_sensors`,rl={topic:`mode`,more:nl,before:`input_present.threshold`,key:`input_present`,errorKeys:[`input_present`],refs:[`input_present.entity_id`,`input_present.role`,`input_present.threshold`,`input_present.on_states`,`input_present.max_age_s`],render:(e,t)=>g`<ls-admin-group-input .env=${e} @ls-piece-update=${tl(t)}></ls-admin-group-input>`},il={topic:`mode`,more:nl,key:`position`,errorKeys:[`position`],refs:[`position`],render:(e,t)=>g`<ls-admin-group-position .env=${e} @ls-piece-update=${tl(t)}></ls-admin-group-position>`},al=(e,t)=>({key:e,control:`number`,topic:`mode`,more:nl,label:fc(e),errorKeys:[e,`input_present`],...F(pc(e)),...t}),ol={type:`input_group`,cards:!0,topics:[`members`,`mode`],fields:[{key:`name`,control:`text`,topic:`members`,label:fc(`name`)},{key:`members`,control:`choice`,multiple:!0,topic:`members`,label:fc(`members`),choices:gc,display:`chips`,addLabel:`admin.field.input_group.add_source`,help:`admin.help.input_group.members`},al(`input_present.threshold`,{visible:el(`input_present.threshold`)}),al(`input_present.on_states`,{control:`text`,multiple:!0,visible:el(`input_present.on_states`)}),al(`input_present.max_age_s`,{visible:el(`input_present.entity_id`)}),{key:`mode`,control:`choice`,topic:`mode`,label:fc(`mode`),choices:uc(`group_mode`,[`manual`,`ats`]),default:pc(`mode`).default,display:`segmented`,labelHidden:!0,help:`admin.help.input_group.mode`},{key:`preferred`,control:`choice`,topic:`mode`,label:fc(`preferred`),choices:_c,help:`admin.help.input_group.preferred`,visible:(e,t)=>(t.mode??`manual`)===`ats`}],special:[rl,il]};b(`ls-segmented`,class extends v{static{this.properties={options:{attribute:!1},value:{type:String},label:{type:String},disabled:{type:Boolean},wrap:{type:Boolean,reflect:!0}}}static{this.styles=o`
    ${S}
    :host {
      display: block;
    }
    .group {
      display: flex;
      box-sizing: border-box;
      inline-size: 100%;
      border: 1px solid var(--ls-divider);
      border-radius: 18px;
      overflow: hidden;
    }
    button {
      box-sizing: border-box;
      flex: 1 1 0;
      min-block-size: 48px;
      min-inline-size: 0;
      padding-block: var(--ls-space-2);
      padding-inline: var(--ls-space-2);
      font: inherit;
      font-weight: 500;
      color: var(--ls-text);
      background: transparent;
      border: 0;
      border-radius: 0;
      cursor: pointer;
    }
    button[aria-checked="true"] {
      background: rgba(var(--rgb-primary-color, 3, 169, 244), 0.12);
      color: var(--ls-accent);
    }
    button:focus-visible {
      outline: 2px solid var(--ls-accent);
      outline-offset: -4px;
    }
    :host([wrap]) {
      container-type: inline-size;
    }
    @container (max-width: 479.98px) {
      :host([wrap]) .group {
        flex-wrap: wrap;
      }
      :host([wrap]) button {
        flex: 1 1 40%;
      }
      :host([wrap]) button:nth-child(n + 3) {
        border-block-start: 1px solid var(--ls-divider);
      }
    }
    button:disabled {
      opacity: 0.5;
      cursor: default;
    }
  `}constructor(){super(),this._onKey=e=>{if(this.disabled||this.options.length===0)return;let t=[...this.shadowRoot?.querySelectorAll(`button`)??[]],n=t.indexOf(e.target);if(n===-1)return;let r=this.options.length-1,i=this._isRtl()?`ArrowLeft`:`ArrowRight`,a=this._isRtl()?`ArrowRight`:`ArrowLeft`,o;if(e.key===i||e.key===`ArrowDown`)o=n===r?0:n+1;else if(e.key===a||e.key===`ArrowUp`)o=n===0?r:n-1;else if(e.key===`Home`)o=0;else if(e.key===`End`)o=r;else return;e.preventDefault(),t[o]?.focus(),this._select(this.options[o].value)},this.options=[],this.value=``,this.label=``,this.disabled=!1,this.wrap=!1}render(){let e=this.options.findIndex(e=>e.value===this.value),t=e===-1?0:e;return g`<div class="group" role="radiogroup" aria-label=${this.label===``?_:this.label} @keydown=${this._onKey}>
      ${this.options.map((n,r)=>g`<button
          type="button"
          role="radio"
          part=${r===e?`segment selected`:`segment`}
          aria-checked=${r===e?`true`:`false`}
          tabindex=${r===t?0:-1}
          ?disabled=${this.disabled}
          @click=${()=>this._select(n.value)}
        >
          ${n.label}
        </button>`)}
    </div>`}focus(e){let t=[...this.shadowRoot?.querySelectorAll(`button`)??[]],n=this.options.findIndex(e=>e.value===this.value);t[n===-1?0:n]?.focus(e)}_select(e){this.disabled||y(this,`ls-segmented-change`,{value:e})}_isRtl(){return this.closest(`[dir]`)?.getAttribute(`dir`)===`rtl`||getComputedStyle(this).direction===`rtl`}}),b(`ls-switch`,class extends v{static{this.properties={checked:{type:Boolean},disabled:{type:Boolean},label:{type:String},accessibleLabel:{type:String},description:{type:String},errorText:{type:String},invalid:{type:Boolean}}}static{this.styles=o`
    ${S}
    :host {
      display: inline-flex;
      align-items: center;
      flex: none;
      block-size: 24px;
    }
    :host([described]) {
      display: inline-flex;
      flex-direction: column;
      align-items: flex-start;
      flex: 0 1 auto;
      block-size: auto;
      gap: 0;
    }
    :host([described]) button {
      margin-block: 0;
    }
    .description,
    .error {
      margin-block-start: 4px;
      font-size: var(--ls-font-small, 0.875rem);
      overflow-wrap: anywhere;
    }
    .description {
      color: var(--ls-text-secondary);
    }
    .error {
      display: flex;
      gap: 6px;
      color: var(--ls-error);
      font-weight: 600;
    }
    button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: var(--ls-space-3);
      box-sizing: border-box;
      min-block-size: 48px;
      min-inline-size: 48px;
      margin-block: -12px;
      padding: 0;
      font: inherit;
      color: var(--ls-text);
      background: transparent;
      border: 0;
      cursor: pointer;
      text-align: start;
    }
    #label {
      min-inline-size: 0;
      overflow-wrap: anywhere;
    }
    .track {
      position: relative;
      flex: none;
      inline-size: 34px;
      block-size: 14px;
      border-radius: 7px;
      box-sizing: border-box;
      border: 0;
      background: color-mix(in srgb, var(--ls-text) 50%, var(--ls-surface));
      transition: background 0.15s;
    }
    .thumb {
      position: absolute;
      inset-block-start: -3px;
      inset-inline-start: -2px;
      inline-size: 20px;
      block-size: 20px;
      border-radius: 50%;
      background: var(--switch-unchecked-button-color, #fafafa);
      box-shadow:
        0 1px 2px rgba(0, 0, 0, 0.3),
        0 0 0 1px color-mix(in srgb, var(--ls-text) 50%, var(--ls-surface));
      transition: inset-inline-start 0.15s;
    }
    button[aria-checked="true"] .track {
      background: var(--switch-checked-track-color, color-mix(in srgb, var(--ls-accent) 50%, transparent));
    }
    button[aria-checked="true"] .thumb {
      background: var(--switch-checked-button-color, var(--ls-accent));
      inset-inline-start: 16px;
    }
    button:focus-visible {
      outline: 2px solid var(--ls-accent);
      outline-offset: 2px;
    }
    button:disabled {
      opacity: 0.5;
      cursor: default;
    }
    @media (prefers-reduced-motion: reduce) {
      .track,
      .thumb {
        transition: none;
      }
    }
  `}constructor(){super(),this._onClick=()=>{this.disabled||y(this,`ls-switch-change`,{checked:!this.checked})},this.checked=!1,this.disabled=!1,this.label=``,this.accessibleLabel=``,this.description=``,this.errorText=``,this.invalid=!1}updated(){this.toggleAttribute(`described`,this.description!==``||this.errorText!==``)}render(){let e=[this.description===``?``:`description`,this.errorText===``?``:`error`].filter(e=>e!==``);return g`<button
      type="button"
      role="switch"
      aria-invalid=${this.invalid||this.errorText!==``?`true`:_}
      aria-describedby=${e.length===0?_:e.join(` `)}
      aria-checked=${this.checked?`true`:`false`}
      aria-labelledby=${this.accessibleLabel===``&&this.label!==``?`label`:_}
      aria-label=${this.accessibleLabel===``?_:this.accessibleLabel}
      ?disabled=${this.disabled}
      @click=${this._onClick}
    >
      <span class="track" aria-hidden="true"><span class="thumb"></span></span>
      ${this.label===``?_:g`<span id="label">${this.label}</span>`}
    </button>
    ${this.description===``?_:g`<div id="description" class="description">${this.description}</div>`}
    ${this.errorText===``?_:g`<div id="error" class="error" role="alert"><span aria-hidden="true">⚠</span><span>${this.errorText}</span></div>`}`}focus(e){this.shadowRoot?.querySelector(`button`)?.focus(e)}});var sl={numberingSystem:`latn`};function cl(e){let t={numeric:`always`,style:`short`,...sl};try{return new Intl.RelativeTimeFormat(e,t)}catch{return new Intl.RelativeTimeFormat(`en`,t)}}function ll(e,t){let n=Math.floor(e/60),r=e%60;return n===0?t(`duration.min`,{n:r}):r===0?t(`duration.hour`,{n}):t(`duration.hour_min`,{h:n,m:r})}function ul(e,t,n){if(e===void 0)return``;let r=(Date.parse(e)-t.getTime())/1e3;return r>0?ll(Math.ceil(r/60),n):``}function dl(e,t,n,r){if(e===void 0)return``;let i=Date.parse(e);if(Number.isNaN(i))return``;let a=(i-t.getTime())/1e3;return a>0?`${function(e){let t=e.formatToParts(1234567,`minute`),n=t.findIndex(e=>e.type===`integer`);return t.slice(0,Math.max(n,0)).map(e=>e.value).join(``)}(cl(n))}${ll(Math.ceil(a/60),r)}`:``}function fl(e,t){let n=new Date(e);if(Number.isNaN(n.getTime()))return``;let r={timeStyle:`short`,...sl};try{return new Intl.DateTimeFormat(t,r).format(n)}catch{return new Intl.DateTimeFormat(`en`,r).format(n)}}function pl(e,t,n){let r=new Date(e);if(Number.isNaN(r.getTime()))return``;let i={weekday:`long`,day:`numeric`,month:`long`,...r.getFullYear()===t.getFullYear()?{}:{year:`numeric`},...sl};try{return new Intl.DateTimeFormat(n,i).format(r)}catch{return new Intl.DateTimeFormat(`en`,i).format(r)}}function ml(e,t){if(!e.startsWith(t))return;let n=e.slice(t.length),r=/^\d+$/.test(n)?Number(n):NaN;return r>0?r:void 0}function hl(e,t){if(e===`automatic`)return t(`override.automatic`);if(e===`keep_off`)return t(`override.keep_off`);let n=ml(e,`keep_on_`);return n===void 0?e:t(`override.keep_on`,{duration:ll(n,t)})}var gl=0;b(`ls-admin-field`,class extends v{static{this.properties={control:{type:String},multiple:{type:Boolean},label:{type:String},value:{attribute:!1},shownDefault:{attribute:!1},isDefault:{type:Boolean},unit:{type:String},step:{type:String},scale:{type:Number},choices:{attribute:!1},error:{type:String},t:{attribute:!1},lang:{type:String},disabled:{type:Boolean},resetKey:{attribute:!1},help:{type:String},placeholder:{type:String},display:{type:String},labelHidden:{type:Boolean},addLabel:{type:String},adding:{state:!0},held:{state:!0},addText:{state:!0},addInvalid:{state:!0}}}static{this.styles=[...C,o`
      .ls-field {
        display: flex;
        flex-direction: column;
        gap: 4px;
        min-inline-size: 0;
        padding-block: 4px;
      }
      .ls-field-label {
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small, 0.875rem);
        font-weight: 500;
        overflow-wrap: anywhere;
      }
      .ls-sr {
        position: absolute;
        inline-size: 1px;
        block-size: 1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
      }
      .ls-help {
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small, 0.875rem);
        overflow-wrap: anywhere;
      }
      .ls-badged {
        position: relative;
        display: flex;
      }
      .ls-badged select {
        position: absolute;
        inset: 0;
        inline-size: 100%;
        opacity: 0;
        cursor: pointer;
      }
      .ls-badged .ls-box {
        display: flex;
        align-items: center;
        gap: 8px;
        box-sizing: border-box;
        inline-size: 100%;
        min-block-size: 48px;
        padding-inline: 8px;
        background: var(--ls-surface);
        border: 1px solid var(--ls-divider);
        border-radius: var(--ls-radius);
      }
      .ls-badged .ls-box .ls-grow {
        flex: 1 1 auto;
      }
      .ls-badged:focus-within .ls-box {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
      .ls-lvl {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex: none;
        inline-size: 24px;
        block-size: 24px;
        box-sizing: border-box;
        border-radius: 50%;
        background: var(--ls-divider);
        color: var(--ls-text-secondary);
        font-size: 12px;
        font-weight: 600;
      }
      .ls-numbox {
        display: flex;
        align-items: center;
        box-sizing: border-box;
        inline-size: 8rem;
        max-inline-size: 100%;
        min-block-size: 48px;
        padding-inline: 8px;
        gap: 4px;
        background: var(--ls-surface);
        border: 1px solid var(--ls-divider);
        border-radius: var(--ls-radius);
      }
      .ls-numbox:focus-within {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
      .ls-numbox.ls-invalid {
        border: 2px solid var(--ls-error);
      }
      .ls-numbox input[type="text"] {
        flex: 1 1 auto;
        inline-size: 0;
        min-block-size: 44px;
        padding: 0;
        border-radius: 0;
        background: transparent;
        border: none;
        outline: none;
        text-align: start;
      }
      .ls-unit {
        flex: none;
        color: var(--ls-text-secondary);
      }
      input.ls-default {
        color: var(--ls-text-secondary);
      }
      input[type="text"] {
        box-sizing: border-box;
        min-block-size: 48px;
        min-inline-size: 0;
        inline-size: 100%;
        padding-inline: 8px;
        font: inherit;
        color: var(--ls-text);
        background: var(--ls-surface);
        border: 1px solid var(--ls-divider);
        border-radius: var(--ls-radius);
      }
      input[aria-invalid="true"] {
        border: 2px solid var(--ls-error);
      }
      input:focus-visible,
      select:focus-visible {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
      .ls-error {
        display: flex;
        gap: 6px;
        align-items: center;
        color: var(--ls-error);
        font-weight: 600;
        overflow-wrap: anywhere;
      }
      .ls-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }
      .ls-chip {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        min-block-size: 48px;
        padding-inline-start: 12px;
        border: 1px solid var(--ls-divider);
        border-radius: 24px;
      }
      .ls-chip button {
        min-inline-size: 48px;
        min-block-size: 48px;
        color: inherit;
        font: inherit;
        background: transparent;
        border: none;
        cursor: pointer;
      }
      .ls-chip button:focus-visible,
      select:focus-visible {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
      .ls-add-choice {
        align-self: flex-start;
        min-block-size: 48px;
        max-inline-size: 100%;
        padding-inline: 8px;
        font: inherit;
        color: var(--ls-text);
        background: var(--ls-surface);
        border: 1px solid var(--ls-divider);
        border-radius: var(--ls-radius);
      }
      ls-button.ls-add {
        align-self: flex-start;
      }
      .ls-toggle {
        box-sizing: border-box;
        min-block-size: 48px;
        padding-inline: 16px;
        color: var(--ls-text);
        font: inherit;
        background: var(--ls-surface);
        border: 1px solid var(--ls-divider);
        border-radius: 24px;
        cursor: pointer;
      }
      .ls-toggle[aria-pressed="true"] {
        color: var(--ls-accent);
        font-weight: 400;
        background: color-mix(in srgb, var(--ls-accent) 12%, var(--ls-surface));
        border-color: var(--ls-accent);
        box-shadow: none;
      }
      .ls-toggle:focus-visible {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
      .ls-check {
        display: flex;
        align-items: center;
        gap: 8px;
        min-block-size: 48px;
      }
      ls-switch {
        max-inline-size: 100%;
        margin-block: 12px;
      }
      .ls-check input {
        inline-size: 24px;
        block-size: 24px;
        margin: 0;
      }
    `]}constructor(){super(),this.refocusAdd=!1,this.uid=`ls-field-${gl++}`,this.addFraction=!1,this.pending=!1,this.lastEmitted=void 0,this.control=`text`,this.multiple=!1,this.label=``,this.value=null,this.shownDefault=null,this.isDefault=!1,this.unit=``,this.step=``,this.scale=1,this.choices=[],this.error=``,this.t=e=>e,this.lang=`en`,this.disabled=!1,this.help=``,this.placeholder=``,this.display=``,this.labelHidden=!1,this.addLabel=``,this.adding=!1,this.held=null,this.addText=``,this.addInvalid=!1}willUpdate(e){this.hasUpdated&&(e.has(`value`)&&JSON.stringify(this.value)!==JSON.stringify(this.lastEmitted)||e.has(`resetKey`))&&(this.held=null,this.addText=``,this.addInvalid=!1,this.lastEmitted=void 0,this.setPending(!1))}connectedCallback(){super.connectedCallback(),(this.held!==null||this.addInvalid)&&this.setPending(!0)}disconnectedCallback(){super.disconnectedCallback(),this.setPending(!1)}setPending(e){e!==this.pending&&(this.pending=e,y(this,`ls-field-pending`,{pending:e}))}emit(e){this.lastEmitted=e,y(this,`ls-field-change`,{value:e})}onBlur(){y(this,`ls-field-blur`,void 0)}show(e){return typeof e==`number`?ao(e/this.scale,this.lang):``}read(e){let t=io(e,this.lang);return typeof t==`number`?Number((t*this.scale).toFixed(9)):t}onNumberInput(e){let t=e.target.value,n=this.read(t);n===`invalid`?(this.held=t,this.setPending(!0)):(this.held=null,this.setPending(!1),this.emit(n))}onTimeInput(e){let t=e.target.value,n=oo(t,this.lang);n===`invalid`?(this.held=t,this.setPending(!0)):(this.held=null,this.setPending(!1),this.emit(n))}onTextInput(e){let t=e.target.value;this.emit(t===``?null:t)}list(){return Array.isArray(this.value)?this.value:Array.isArray(this.shownDefault)?this.shownDefault:[]}removeAt(e){this.emit(this.list().filter((t,n)=>n!==e))}commitAdd(){let e=this.addText.trim();if(e===``){this.addInvalid=!1,this.setPending(!1);return}let t=e;if(this.control===`number`){let n=this.read(e);if(n===`invalid`||n===null||(this.addFraction=this.display===`chips`&&!Number.isInteger(n),this.addFraction)){this.addInvalid=!0,this.setPending(!0);return}t=n}if(this.addText=``,this.addInvalid=!1,this.setPending(!1),this.display===`chips`&&this.list().includes(t))return this.closeAdd();let n=[...this.list(),t];this.display===`chips`&&this.control===`number`&&n.sort((e,t)=>Number(e)-Number(t)),this.emit(n),this.display===`chips`&&this.closeAdd()}closeAdd(){this.adding=!1,this.refocusAdd=!0}onAddInput(e){this.addText=e.target.value,this.addInvalid&&(this.addInvalid=!1,this.setPending(!1))}onAddKey(e){e.key===`Enter`?(e.preventDefault(),this.commitAdd()):e.key===`Escape`&&this.display===`chips`&&(e.preventDefault(),e.stopPropagation(),this.addText=``,this.addInvalid=!1,this.setPending(!1),this.closeAdd())}onChoiceChange(e){let t=e.target.value;this.emit(t===``?null:this.choices.find(e=>String(e.value)===t)?.value??t)}onCheck(e,t){let n=this.list().map(String),r=t?[...n.filter(t=>t!==e),e]:n.filter(t=>t!==e),i=this.choices.map(e=>String(e.value));r.sort((e,t)=>i.indexOf(e)-i.indexOf(t)),this.emit(r)}get localError(){return this.held===null&&!this.addInvalid?``:this.addInvalid&&this.addFraction?this.t(`admin.error.invalid_duration`):this.t(this.control===`time`?`admin.field.not_a_time`:`admin.field.not_a_number`)}aria(e){let t=[this.help===``?``:`${this.uid}-help`,e===``?``:`${this.uid}-error`].filter(e=>e!==``);return{invalid:e===``?_:`true`,described:t.length===0?_:t.join(` `)}}unitNote(){return this.unit===``?_:g`<span class="ls-secondary"><bdi>${this.unit}</bdi></span>`}placeholderText(e){return this.placeholder===``?e&&(this.shownDefault===null||this.shownDefault===void 0)?`—`:``:this.placeholder}renderSingleNumberOrText(e){let t=this.aria(e),n=this.control===`number`,r=this.control===`time`,i=this.held??(this.value===null||this.value===void 0?n?this.show(this.shownDefault):typeof this.shownDefault==`string`?r?so(this.shownDefault,this.lang):this.shownDefault:``:n?this.show(this.value):r?so(this.value,this.lang):String(this.value)),a=this.value===null||this.value===void 0,o=g`<input
      id=${this.uid}
      type="text"
      class=${this.isDefault&&a?`ls-grow ls-default`:`ls-grow`}
      dir=${n||r?`ltr`:_}
      inputmode=${n?`decimal`:r?`numeric`:_}
      placeholder=${this.placeholderText(n)||_}
      .value=${i}
      ?disabled=${this.disabled}
      aria-invalid=${t.invalid}
      aria-describedby=${t.described}
      @input=${n?this.onNumberInput:r?this.onTimeInput:this.onTextInput}
      @blur=${this.onBlur}
    />`;return n?g`<div class="ls-numbox ${e===``?``:`ls-invalid`}">
      ${o}${this.unit===``?_:g`<span class="ls-unit"><bdi>${this.unit}</bdi></span>`}
    </div>`:g`<div class="ls-row">${o}${this.unitNote()}</div>`}renderChips(e){let t=this.aria(e),n=this.control===`number`;return g`<div class="ls-chips">
        ${this.list().map((e,t)=>{let r=n?this.show(e):String(e);return g`<span class="ls-chip"
            ><bdi>${r}</bdi
            ><button
              type="button"
              aria-label=${this.t(`admin.field.remove_value`,{value:r})}
              ?disabled=${this.disabled}
              @click=${()=>this.removeAt(t)}
            >
              ✕
            </button></span
          >`})}
      </div>
      <div class="ls-row">
        <input
          id=${this.uid}
          type="text"
          class="ls-grow"
          dir=${n?`ltr`:_}
          inputmode=${n?`decimal`:_}
          .value=${this.addText}
          ?disabled=${this.disabled}
          aria-invalid=${t.invalid}
          aria-describedby=${t.described}
          @input=${this.onAddInput}
          @keydown=${this.onAddKey}
          @blur=${()=>{this.commitAdd(),this.onBlur()}}
        />
        ${this.unitNote()}
        <button type="button" ?disabled=${this.disabled} @click=${this.commitAdd}>
          ${this.t(`admin.field.add_value`)}
        </button>
      </div>`}renderDurationChips(e){let t=this.aria(e);return g`<div role="group" class="ls-chips" aria-labelledby="${this.uid}-label" aria-describedby=${t.described}>
        ${this.list().map((e,t)=>{let n=typeof e==`number`?ll(e,this.t):String(e);return g`<span class="ls-chip" data-chip=${String(e)}
              ><bdi>${n}</bdi
              ><button
                type="button"
                aria-label=${this.t(`admin.field.remove_value`,{value:n})}
                ?disabled=${this.disabled}
                @click=${()=>this.removeAt(t)}
              >
                ✕
              </button></span
            >`})}
        ${this.adding?g`<div class="ls-numbox ${e===``&&!this.addInvalid?``:`ls-invalid`}">
                <input
                  id=${this.uid}
                  data-add-box
                  type="text"
                  dir="ltr"
                  inputmode="decimal"
                  aria-label=${this.label}
                  .value=${this.addText}
                  ?disabled=${this.disabled}
                  aria-invalid=${t.invalid}
                  aria-describedby=${t.described}
                  @input=${this.onAddInput}
                  @keydown=${this.onAddKey}
                  @blur=${()=>{this.commitAdd(),this.onBlur()}}
                />${this.unitNote()}
              </div>`:g`<ls-button
                class="ls-add"
                data-add
                variant="outlined"
                .label=${this.addLabel}
                ?disabled=${this.disabled}
                @click=${()=>this.adding=!0}
              ></ls-button>`}
      </div>`}currentChoice(){return this.value!==null&&this.value!==void 0?String(this.value):typeof this.shownDefault==`string`||typeof this.shownDefault==`number`?String(this.shownDefault):``}updated(e){if(e.has(`adding`)&&this.adding&&this.shadowRoot?.querySelector(`[data-add-choice], [data-add-box]`)?.focus(),this.refocusAdd){let e=this.shadowRoot?.querySelector(`[data-add]`);e!=null&&(this.refocusAdd=!1,e.focus())}if(this.control!==`choice`||this.multiple)return;let t=this.shadowRoot?.querySelector(`select`);t!=null&&(t.value=this.currentChoice())}onAddChoice(e){let t=e.target.value;t!==``&&(this.onCheck(t,!0),this.adding=!1,this.refocusAdd=!0)}onAddChoiceKey(e){e.key===`Escape`&&(e.stopPropagation(),this.adding=!1,this.refocusAdd=!0)}renderChoiceChips(e){let t=this.aria(e),n=this.list().map(String),r=e=>this.choices.find(t=>String(t.value)===e)?.label??e,i=this.choices.filter(e=>!n.includes(String(e.value)));return g`<div role="group" class="ls-chips" aria-labelledby="${this.uid}-label" aria-describedby=${t.described}>
        ${n.map(e=>g`<span class="ls-chip" data-chip=${e}
              ><bdi>${r(e)}</bdi
              ><button
                type="button"
                aria-label=${this.t(`admin.field.remove_value`,{value:r(e)})}
                ?disabled=${this.disabled}
                @click=${()=>this.onCheck(e,!1)}
              >
                ✕
              </button></span
            >`)}
      </div>
      ${i.length===0||this.adding?_:g`<ls-button
              class="ls-add"
              data-add
              variant="outlined"
              .label=${this.addLabel}
              ?disabled=${this.disabled}
              @click=${()=>this.adding=!0}
            ></ls-button>`}
      ${this.adding&&i.length>0?g`<select
              class="ls-add-choice"
              data-add-choice
              aria-label=${this.addLabel}
              @change=${this.onAddChoice}
              @keydown=${this.onAddChoiceKey}
              @blur=${()=>this.adding=!1}
            >
              <option value="" selected>${this.t(`admin.field.choose`)}</option>
              ${i.map(e=>g`<option value=${String(e.value)}>${e.label}</option>`)}
            </select>`:_}`}renderChoice(e){let t=this.aria(e);if(this.multiple&&this.display===`chips`)return this.renderChoiceChips(e);if(this.multiple&&this.display===`toggles`){let e=new Set(this.list().map(String));return g`<div
        role="group"
        class="ls-chips"
        aria-labelledby="${this.uid}-label"
        aria-describedby=${t.described}
      >
        ${this.choices.map(t=>{let n=e.has(String(t.value));return g`<button
            type="button"
            class="ls-toggle"
            data-toggle=${String(t.value)}
            aria-pressed=${n?`true`:`false`}
            ?disabled=${this.disabled}
            @click=${()=>this.onCheck(String(t.value),!n)}
            @blur=${this.onBlur}
          >
            ${n?`✓ `:``}${t.label}
          </button>`})}
      </div>`}if(this.multiple){let e=new Set(this.list().map(String));return g`<div role="group" aria-labelledby="${this.uid}-label" aria-describedby=${t.described}>
        ${this.choices.map(t=>g`<label class="ls-check"
              ><input
                type="checkbox"
                .checked=${e.has(String(t.value))}
                ?disabled=${this.disabled}
                @change=${e=>this.onCheck(String(t.value),e.target.checked)}
                @blur=${this.onBlur}
              />${t.label}</label
            >`)}
      </div>`}let n=this.currentChoice();if(this.display===`segmented`)return g`<ls-segmented
        id=${this.uid}
        .options=${this.choices.map(e=>({value:String(e.value),label:e.label}))}
        .value=${n}
        .label=${this.label}
        ?disabled=${this.disabled}
        aria-describedby=${t.described}
        @ls-segmented-change=${e=>{e.stopPropagation(),this.emit(this.choices.find(t=>String(t.value)===e.detail.value)?.value??e.detail.value)}}
      ></ls-segmented>`;let r=this.choices.find(e=>String(e.value)===n);return g`<div class="ls-row ${this.display===`badged`?`ls-badged`:``}">
      ${this.display===`badged`?g`<div class="ls-box" aria-hidden="true" data-box>
              ${r?.badge===void 0?_:g`<span class="ls-lvl" data-level>${r.badge}</span>`}
              <bdi class="ls-grow">${r?.label??this.t(`admin.field.none`)}</bdi>
              <span>▾</span>
            </div>`:_}
      <select
        id=${this.uid}
        class="ls-grow"
        .value=${n}
        ?disabled=${this.disabled}
        aria-invalid=${t.invalid}
        aria-describedby=${t.described}
        @change=${this.onChoiceChange}
        @blur=${this.onBlur}
      >
        <option value="" ?selected=${n===``}>${this.t(`admin.field.none`)}</option>
        ${this.choices.map(e=>g`<option value=${String(e.value)} ?selected=${String(e.value)===n}>${e.label}</option>`)}
      </select>
    </div>`}renderToggle(e){let t=(this.value===null||this.value===void 0?this.shownDefault:this.value)===!0;return g`<ls-switch
      id=${this.uid}
      .checked=${t}
      .label=${this.label}
      .description=${this.help}
      .errorText=${e}
      ?disabled=${this.disabled}
      @ls-switch-change=${e=>{e.stopPropagation(),this.emit(e.detail.checked)}}
    ></ls-switch>`}renderLabel(){return this.control===`toggle`?_:this.control===`choice`&&this.multiple||this.multiple&&this.display===`chips`?g`<span id="${this.uid}-label" class="ls-field-label">${this.label}</span>`:g`<label id="${this.uid}-label" class="ls-field-label ${this.labelHidden?`ls-sr`:``}" for=${this.uid}
      >${this.label}</label
    >`}render(){let e=this.localError||this.error,t;t=this.control===`toggle`?this.renderToggle(e):this.control===`choice`?this.renderChoice(e):this.multiple&&this.display===`chips`?this.renderDurationChips(e):this.multiple?this.renderChips(e):this.renderSingleNumberOrText(e);let n=this.control===`toggle`;return g`<div class="ls-field">
      ${this.renderLabel()} ${t}
      ${this.help===``||n?_:g`<div id="${this.uid}-help" class="ls-help">${this.help}</div>`}
      ${e===``||n?_:g`<div id="${this.uid}-error" class="ls-error" role="alert">
              <span aria-hidden="true">⚠</span><span>${e}</span>
            </div>`}
    </div>`}}),b(`ls-admin-load-action`,class extends v{static{this.properties={env:{attribute:!1},suggestion:{attribute:!1}}}static{this.styles=[...C,o`
      :host {
        display: block;
      }
      .ls-field {
        display: flex;
        flex-direction: column;
        gap: 4px;
        padding-block: 4px;
      }
      .ls-field-label {
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small, 0.875rem);
        font-weight: 500;
        overflow-wrap: anywhere;
      }
      .ls-help {
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small, 0.875rem);
        overflow-wrap: anywhere;
      }
      select,
      input.ls-value {
        box-sizing: border-box;
        min-block-size: 48px;
        inline-size: 100%;
        padding-inline: 8px;
        font: inherit;
        color: var(--ls-text);
        background: var(--ls-surface);
        border: 1px solid var(--ls-divider);
        border-radius: var(--ls-radius);
      }
      select:focus-visible,
      input:focus-visible {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
    `]}get action(){let e=this.env.item.action;return typeof e==`object`&&e?e:{}}get kinds(){let e=this.action.kind;return this.suggestion?.kinds??(e===void 0?[]:[e])}emit(e){y(this,`ls-piece-update`,{key:`action`,value:e})}onKind(e){let t=e.target.value;t!==``&&this.emit({kind:t})}onValue(e,t){this.emit({kind:e,value:t})}renderValue(e){let{t,lang:n}=this.env,r=this.suggestion?.values[e]??{},i=`admin.field.load.action_value.${e}`,a=t(i)===i?t(`admin.settings.action_value`):t(i),o=this.action.kind===e?this.action.value:void 0;if(Array.isArray(r.options)||this.suggestion?.values[e]===void 0&&typeof o==`string`){let t=r.options??[];return g`<div class="ls-field">
        <label class="ls-field-label" for="value">${a}</label>
        <input
          id="value"
          class="ls-value"
          type="text"
          list=${t.length>0?`options`:_}
          dir="ltr"
          .value=${typeof o==`string`?o:``}
          @input=${t=>{let n=t.target.value;n===``?this.emit({kind:e}):this.onValue(e,n)}}
        />
        ${t.length>0?g`<datalist id="options">${t.map(e=>g`<option value=${e}></option>`)}</datalist>`:_}
      </div>`}return g`<ls-admin-field
      control="number"
      .label=${a}
      .unit=${e===`set_temperature`||e===`set_water_temperature`?this.env.hass.config?.unit_system?.temperature??`°C`:``}
      .value=${typeof o==`number`?o:null}
      .step=${r.step===void 0?``:String(r.step)}
      .t=${t}
      .lang=${n}
      .resetKey=${this.env.resetKey}
      @ls-field-pending=${e=>{e.stopPropagation(),y(this,`ls-item-pending`,{id:this.env.id,key:`action`,pending:e.detail.pending})}}
      @ls-field-change=${t=>{t.stopPropagation();let n=t.detail.value;n==null?this.emit({kind:e}):this.onValue(e,n)}}
    ></ls-admin-field>`}render(){if(this.env===void 0)return _;let e=this.kinds;if(e.length===1&&e[0]===`turn_off`)return _;let{t}=this.env,n=this.action.kind,r=n!==void 0&&n!==`turn_off`;return g`${e.length>1?g`<div class="ls-field">
            <label class="ls-field-label" for="kind">${t(`admin.field.load.action`)}</label>
            <select id="kind" class="ls-kind" .value=${n??``} @change=${this.onKind}>
              ${n===void 0?g`<option value="" selected>${t(`admin.field.none`)}</option>`:_}
              ${e.map(e=>g`<option value=${e} ?selected=${e===n}>${t(`admin.field.choice.shed_action.${e}`)}</option>`)}
            </select>
            <div class="ls-help">${t(`admin.help.load.action`)}</div>
          </div>`:_}${r?this.renderValue(n):_}`}});function _l(e){return g`<span class="ls-marker" aria-hidden="true" ?data-closed=${!e}>${e?`▾`:`▸`}</span>`}var eu=o`
  .ls-marker {
    display: inline-block;
  }
  .ls-marker[data-closed]:dir(rtl) {
    transform: scaleX(-1);
  }
`,tu={ok:`mdi:check-circle`,blocks:`mdi:close-circle`,info:`mdi:information-outline`};b(`ls-admin-load-why`,class extends v{static{this.properties={checks:{attribute:!1},now:{attribute:!1},t:{attribute:!1},lang:{type:String}}}static{this.styles=C}constructor(){super(),this.now=new Date,this.t=e=>e,this.lang=`en`}label(e){let t=this.t(`admin.check.${e}`);return t===`admin.check.${e}`?e:t}detail(e){return e.text!==null&&e.text!==``?e.text:Object.entries(e.params).map(([e,t])=>`${e}: ${String(t)}`).join(`, `)}eta(e){if(e.eta===null)return``;let t=dl(e.eta,this.now,this.lang,this.t);return t===``?``:this.t(`admin.why.eta`,{time:t})}render(){let e=Array.isArray(this.checks)?this.checks:[];if(e.length===0)return g`<div class="ls-text ls-secondary">${this.t(`admin.empty.checks`)}</div>`;let t=this.t;return g`<ul>
      ${e.map(e=>{let n=this.detail(e),r=this.eta(e);return g`<li class="ls-item">
          <div class="ls-row">
            <strong>${this.label(e.key)}</strong>
            <span class="ls-state ls-result-${e.result}"
              >${x(tu[e.result]??`mdi:help-circle`)}<span
                >${t(`admin.result.${e.result}`)}</span
              ></span
            >
          </div>
          ${n===``?_:g`<div class="ls-text ls-secondary">${n}</div>`}
          ${r===``?_:g`<div class="ls-text ls-secondary">${r}</div>`}
        </li>`})}
    </ul>`}});function nu(e,t,n,r={}){let i=t.entity_id??null;return t.state!==`locked_out`||i===null?_:g`<ls-button
    .label=${n(`admin.action.clear_lockout`)}
    .accessibleLabel=${n(`admin.action.clear_lockout_named`,{name:t.name})}
    @click=${t=>y(e,`ls-admin-action`,{action:`clear_lockout`,entityId:i,trigger:t.currentTarget,fallback:r.fallback})}
  ></ls-button>`}function L(e,t,n=0){let r={maximumFractionDigits:n,useGrouping:!1,numberingSystem:`latn`};try{return new Intl.NumberFormat(t,r).format(e)}catch{return new Intl.NumberFormat(`en`,r).format(e)}}function ru(e,t,n){return Math.abs(e)<1e3?n(`admin.power.w`,{value:L(e,t)}):n(`admin.power.kw`,{value:L(e/1e3,t,1)})}function iu(e){let t=e.active_headroom?.source_id;return(t===void 0?void 0:e.sources.find(e=>e.id===t))??e.sources.find(t=>t.id===e.supply.state)}function au(e){return e.supply.state===`undetermined`||e.supply.state===`ambiguous`}function ou(e){return au(e)?``:e.supply.source===``?iu(e)?.name??``:e.supply.source}function su(e,t){return e.supply.candidates.map(n=>e.sources.find(e=>e.id===n)?.name??t(`admin.supply.removed`)).join(`, `)}function cu(e,t,n,r=!0){let i=iu(e),a=[];return i?.flow_w!==null&&i?.flow_w!==void 0&&a.push(ru(i.flow_w,t,n)),r&&i?.voltage_v!==null&&i?.voltage_v!==void 0&&a.push(n(`admin.power.v`,{value:L(i.voltage_v,t)})),a.join(` · `)}function lu(e,t,n,r){return t===`a`?r(`admin.power.a`,{value:L(e,n,1)}):ru(e,n,r)}function uu(e,t,n){let r=e.active_headroom;if(r==null||r.target_pct===null)return;let i=r.cap_a!==null&&r.cap_a>0&&r.target_a!==null&&r.room_a!==null,a=r.cap_w!==null&&r.cap_w>0&&r.target_w!==null&&r.room_w!==null,o=r.binding===`w`?a?`w`:i?`a`:void 0:i?`a`:a?`w`:void 0;if(o===void 0)return;let s=o===`a`?r.cap_a:r.cap_w,c=o===`a`?r.target_a:r.target_w,l=o===`a`?r.room_a:r.room_w,u=Math.max(0,c-l),d=Math.round(u/s*100),f=r.limit_kind===`inverter`?`inverter`:iu(e)?.kind===`generator`?`generator`:`grid`,p=lu(c,o,t,n);return{pct:d,markPct:Math.round(r.target_pct),label:n(`admin.power.of.${f}`,{used:lu(u,o,t,n),size:lu(s,o,t,n)}),markLine:n(d>100?`admin.power.over`:`admin.power.mark`,{target:p})}}function du(e,t){if(!Number.isFinite(e))return``;let n=Math.round(e*60);return n>=1?t(`supply.runtime`,{hours:n>=60?t(`duration.hour`,{n:Math.round(e)}):t(`duration.min`,{n})}):t(`supply.runtime_none`)}function fu(e,t,n){if(e==null)return``;let r=[];return e.soc!==null&&r.push(n(`admin.battery.percent`,{soc:L(e.soc,t)})),e.runtime_h!==null&&r.push(du(e.runtime_h,n)),r.filter(e=>e!==``).join(` · `)}var pu=e=>typeof e==`object`&&!!e&&!Array.isArray(e),R=e=>typeof e==`string`&&e!==``?e:void 0,mu=e=>e===1||e===-1?{sign:e}:{};function hu(e){let t=[],n=(e,n,r={})=>{e!==void 0&&!t.some(t=>t.entity_id===e)&&t.push({entity_id:e,...r,role:n})},r=Array.isArray(e.evidence)?e.evidence:[];for(let e of r)pu(e)&&n(R(e.entity_id),R(e.role)??`evidence`);let i=e.flow;pu(i)&&n(R(i.entity_id),`flow`,mu(i.sign));let a=e.voltage;pu(a)&&(n(R(a.voltage_entity),`voltage`),n(R(a.current_entity),`current`));let o=e.battery;pu(o)&&(n(R(o.soc_entity),`soc`),n(R(o.voltage_entity),`voltage`),n(R(o.power_entity),`power`,mu(o.power_sign)),n(R(o.capacity_entity),`capacity`));let s=Array.isArray(e.solar_entities)?e.solar_entities:[];for(let e of s)n(R(e),`solar`);return t}function gu(e,t,n,r){let i=e=>typeof e?.level==`number`?e.level:0,a=Object.keys(e.working.tiers).filter(n=>n===t||!e.removed.has(n)).sort((t,n)=>i(e.working.tiers[t])-i(e.working.tiers[n])),o=a.indexOf(t),s=new Intl.ListFormat(r,{type:`conjunction`}),c=t=>s.format(t.map(t=>R(e.working.tiers[t]?.name)??n(`admin.settings.new_tier`))),l=a.slice(0,Math.max(o,0)),u=a.slice(o+1);return a.length<=1||o<0?n(`admin.tier.position.only`):l.length===0?n(`admin.tier.position.first`,{names:c(u)}):u.length===0?n(`admin.tier.position.last`,{names:c(l)}):n(`admin.tier.position.middle`,{before:c([l[l.length-1]]),after:c([u[0]])})}var _u=`/config/integrations/integration/load_shedder`,ed={tier:`admin.settings.new_tier`,load:`admin.settings.new_load`,source:`admin.settings.new_source`,input_group:`admin.settings.new_group`},td=e=>typeof e==`string`?e:``;function z(e,t,n){return td(t.name)||(e===`options`?n(`admin.settings.section.options`):td(t.entity_id))||n(ed[e===`options`?`load`:e])}function nd(e,t,n){let r={};for(let[n,i]of Object.entries(e.working.loads))n!==t&&!e.removed.has(n)&&td(i.entity_id)!==``&&(r[td(i.entity_id)]=td(i.name)||td(i.entity_id));if(!n)return r;for(let[n,i]of Object.entries(e.working.sources))if(!(n===t||e.removed.has(n)))for(let e of hu(i))r[e.entity_id]=td(i.name)||n;return r}function rd(e,t,n){let r=nd(e.draft,t,t in e.draft.working.sources),i={ctx:e.ctx,draft:e.draft,item:n,id:t,hass:e.hass,t:e.t,lang:e.lang,usedBy:r,resetKey:e.resetKey,...e.entryId===void 0?{}:{entryId:e.entryId}};e.overview!==void 0&&(i.overview=e.overview,i.now=new Date(e.now===void 0||e.now===0?Date.now():e.now));let a=e.suggestions[t];if(a!==void 0&&(i.suggestion=a),t in e.draft.working.loads&&!(t in e.draft.added)){let n=e.overview?.loads.find(e=>e.id===t);n!==void 0&&(i.live=n,i.now=new Date(e.now===void 0||e.now===0?Date.now():e.now))}return i}function id(e,t,n,r){let i=p1(t,r);return t!==`load`||n in e.draft.stored.loads||!k(r.entity_id)?i:{...i,fields:i.fields.filter(e=>e.key===`entity_id`||e.key===`tier_id`),special:[]}}var ad={grid:`mdi:transmission-tower`,solar:`mdi:white-balance-sunny`,battery:`mdi:battery`,generator:`mdi:generator-stationary`},od=e=>ad[e]??`mdi:flash`;function sd(e,t,n,r){let i=e.sources.find(e=>e.id===t);if(i===void 0)return;let a=e.generators.find(e=>e.id===t),o=i.flow_w===null||i.flow_w===void 0?``:ru(i.flow_w,r,n);if(a!==void 0){let e=`generator.state.${a.state}`,t=n(e)===e?a.state:n(e),r=a.state===`running`;return{text:r&&o!==``?`${t} · ${o}`:t,tone:r?`ok`:`neutral`}}if(i.available===null)return{text:n(`admin.source.cant_tell`),tone:`neutral`};if(i.starting)return{text:n(`admin.source.starting`),tone:`neutral`};if(!i.available)return{text:n(`admin.source.not_live`),tone:`neutral`};if(i.kind===`battery`){let t=fu(e.battery,r,n);if(t!==``)return{text:t,tone:`ok`}}return{text:o===``?n(`admin.source.live`):o,tone:`ok`}}var cd={on:`ok`,shed:`warning`,locked_out:`error`};function ld(e,t,n,r,i){let a=e.loads.find(e=>e.id===t);return a===void 0?void 0:dd(a,n,r,i)}function ud(e,t,n,r,i){let a=e.loads.find(e=>e.id===t);if(a===void 0)return;let o=dd(a,n,r,i);return a.state===`override`?o:{text:fd(a,n,r,i).word,tone:o.tone}}function dd(e,t,n,r){if(e.state===`override`){if(e.override_mode===`keep_off`)return{text:n(`load.state_kept_off`),tone:`neutral`};let t=e.override_until===null?``:fl(e.override_until,r);return t===``?{text:e.override_mode===null?n(`load.state_kept_on`):hl(`${e.override_mode}`,n),tone:`neutral`}:{text:n(`load.kept_on_until`,{time:t}),tone:`neutral`}}let i=[],a=`state.${e.state}`;i.push(e.state===`shed`?n(`tiers.state.switched_off`):n(a)===a?e.state:n(a));let o=e.reason_text??``;o!==``&&i.push(o);let s=ul(e.eta??void 0,new Date(t),n);return s!==``&&i.push(n(`admin.load.back_in`,{eta:s})),{text:i.join(` · `),tone:cd[e.state]??`neutral`}}function fd(e,t,n,r){if(e.state===`override`){if(e.override_mode===`keep_off`)return{word:n(`load.state_kept_off`),rest:``,tone:`neutral`};let t=e.override_until===null?``:fl(e.override_until,r);return t===``?e.override_mode===null?{word:n(`load.state_kept_on`),rest:``,tone:`neutral`}:{word:hl(`${e.override_mode}`,n),rest:``,tone:`neutral`}:{word:n(`load.state_kept_on`),rest:` ${n(`admin.now.until`,{time:t})}`,tone:`neutral`}}let i=`state.${e.state}`,a=e.state===`shed`?n(`tiers.state.switched_off`):n(i)===i?e.state:n(i),o=[],s=e.reason_text??``;s!==``&&o.push(s);let c=ul(e.eta??void 0,new Date(t),n);return c!==``&&o.push(n(`admin.load.back_in`,{eta:c})),{word:a,rest:o.map(e=>` · ${e}`).join(``),tone:cd[e.state]??`neutral`}}var pd=(e,t)=>t(`admin.row.sensors`,{count:hu(e).length}),md=(e,t)=>{let n=e.working.sources[t]?.name,r=e.stored.sources[t]?.name;return typeof n==`string`&&n!==``?n:typeof r==`string`?r:t};function hd(e,t,n,r){let i=e.working.sources[n],a=i?.name;if(typeof a==`string`&&a!==``)return a;let o=t.tier_sources.find(e=>e.id===n)?.name;return typeof o==`string`&&o!==``?o:z(`source`,i??{},r)}function gd(e,t,n,r){let i=e.shed_below,a=e.restore_above;return!t.has_battery||typeof i!=`number`||typeof a!=`number`?``:n(`admin.row.band`,{shed:L(i,r,1),restore:L(a,r,1),unit:t.band_unit??`%`})}function _d(e,t,n,r,i){let a=[],o=gd(e,n,r,i);if(o!==``&&a.push(o),Array.isArray(e.allowed_sources)&&e.allowed_sources.length>0){let o=e.allowed_sources.map(e=>hd(t,n,String(e),r)),s=new Intl.ListFormat(i,{style:`short`,type:`unit`}).format(o);a.push(r(`admin.row.runs_on`,{names:s}))}let s=typeof e.id==`string`?e.id:Object.entries(t.working.tiers).find(([,t])=>t===e)?.[0],c=Object.entries(t.working.loads).filter(([e,n])=>n.tier_id===s&&!t.removed.has(e)).length;return a.push(r(`admin.row.devices`,{count:c})),a.join(` · `)}function ef(e,t,n){let r=Array.isArray(e.members)?e.members.map(String):[];return r.length===0?n(`admin.row.no_sources`):r.map(e=>md(t,e)).join(` · `)}var tf={shed:`var(--ls-warning)`,locked_out:`var(--ls-error)`,override:`var(--ls-accent)`};b(`ls-admin-load-now`,class extends v{static{this.properties={load:{attribute:!1},hass:{attribute:!1},t:{attribute:!1},lang:{type:String},now:{attribute:!1},draftAllowed:{type:Boolean},_busy:{state:!0},_whyOpen:{state:!0}}}static{this.styles=[S,eu,o`
      :host {
        display: block;
        min-inline-size: 0;
      }
      ls-card {
        border-inline-start: 4px solid var(--edge, var(--ls-divider));
      }
      .state {
        margin-block: 0 var(--ls-space-3);
        overflow-wrap: anywhere;
      }
      .label {
        display: block;
        margin-block-end: var(--ls-space-1);
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small);
      }
      .help {
        margin-block: var(--ls-space-2) 0;
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small);
      }
      .keep {
        max-inline-size: 520px;
      }
      details {
        margin-block-start: var(--ls-space-3);
      }
      summary {
        display: flex;
        align-items: center;
        box-sizing: border-box;
        min-block-size: 48px;
        color: var(--ls-accent);
        font-weight: 500;
        cursor: pointer;
      }
      summary {
        gap: var(--ls-space-1);
        list-style: none;
      }
      summary::-webkit-details-marker {
        display: none;
      }
      summary:focus-visible {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
    `]}constructor(){super(),this._choose=e=>{e.stopPropagation();let t=this.load?.override_entity_id??null;if(t===null||this._busy)return;this._busy=!0;let n=this.shadowRoot?.activeElement?.localName===`ls-segmented`;y(this,`ls-admin-action`,{action:`select_override`,entityId:t,option:e.detail.value,done:()=>{this._busy=!1,n&&this.updateComplete.then(async()=>{let e=this.shadowRoot?.querySelector(`ls-segmented`);await e?.updateComplete,e?.focus()})}})},this.t=e=>e,this.lang=`en`,this.now=new Date,this._busy=!1,this._whyOpen=!1}label(e){if(e.kind===`automatic`)return this.t(`override.automatic`);if(e.kind===`keep_off`)return this.t(`admin.now.off`);let t=e.minutes;return t===null?e.option:this.t(`admin.now.on_for`,{duration:ll(t,this.t)})}render(){let e=this.load;if(e===void 0)return _;let{t}=this,n=fd(e,this.now.getTime(),t,this.lang),r=e.override_entity_id,i=r!==null,a=i?this.hass?.states[r]?.state:void 0,o=e.override_options.length===0||a===void 0||a===`unavailable`||a===`unknown`,s=e.override_options.map(e=>({value:e.option,label:this.label(e)})),c=e.state===`locked_out`;return g`<ls-card
      .heading=${t(`admin.now.title`)}
      style=${tf[e.state]===void 0?_:`--edge: ${tf[e.state]}`}
    >
      <p class="state"><b>${n.word}</b>${n.rest===``?_:g`<span>${n.rest}</span>`}</p>
      ${c?g`${nu(this,e,t,{fallback:()=>this.shadowRoot?.querySelector(`ls-segmented`)??this.shadowRoot?.querySelector(`summary`)})}
              <p class="help">${t(`admin.now.locked_help`)}</p>`:_}
      ${c?_:i?g`<div class="keep" aria-busy=${this._busy?`true`:`false`}>
                <span class="label" aria-hidden="true">${t(`admin.now.keep`)}</span>
                <ls-segmented
                  wrap
                  .options=${s}
                  .value=${a??``}
                  .label=${t(`admin.now.keep`)}
                  ?disabled=${this._busy||o}
                  @ls-segmented-change=${this._choose}
                ></ls-segmented>
                <p class="help">${t(o?`admin.now.keep_unavailable`:`admin.now.keep_help`)}</p>
              </div>`:g`<p class="help">${t(`admin.now.not_allowed`)}</p>`}
      ${!c&&this.draftAllowed!==void 0&&this.draftAllowed!==e.override_allowed?g`<p class="help">${t(`admin.now.save_to_apply`)}</p>`:_}
      <details @toggle=${e=>this._whyOpen=e.target.open}>
        <summary>${_l(this._whyOpen)}${t(`admin.why.title`)}</summary>
        <ls-admin-load-why .checks=${e.why} .t=${t} .lang=${this.lang} .now=${this.now}></ls-admin-load-why>
      </details>
    </ls-card>`}});var nf=N.load,B=e=>`admin.field.load.${e}`,V=e=>nf[e]??{},rf=N.load_defaults_by_domain,af=e=>(t,n)=>{let r=n.entity_id,i=typeof r==`string`?r.split(`.`)[0]:void 0;return i===void 0?void 0:rf[i]?.[e]},H=e=>`admin.help.load.${e}`,of=(e,t={})=>({key:e,control:`number`,topic:`advanced`,advanced:!0,label:B(e),...F(V(e)),default:af(e),clearable:!1,...t}),sf={topic:`now`,key:`now`,errorKeys:[],visible:e=>e.live!==void 0,render:e=>{let t=e.item.override_allowed,n=typeof t==`boolean`?t:V(`override_allowed`).default!==!1;return g`<ls-admin-load-now
      .load=${e.live}
      .hass=${e.hass}
      .t=${e.t}
      .lang=${e.lang}
      .now=${e.now??new Date}
      .draftAllowed=${n}
    ></ls-admin-load-now>`}},cf={topic:`action`,key:`action`,errorKeys:[`action`],limitDisplay:e=>{let t=A(e.item,`action.kind`);return t===`set_temperature`||t===`set_water_temperature`?{unit:e.hass.config?.unit_system?.temperature??`°C`}:{}},visible:e=>{let t=A(e.item,`action.kind`),n=e.suggestion?.kinds??(typeof t==`string`?[t]:[]);return n.length>1||n.length===1&&n[0]!==`turn_off`},render:(e,t)=>g`<ls-admin-load-action
      .env=${e}
      .suggestion=${e.suggestion}
      @ls-piece-update=${e=>{e.stopPropagation(),t(e.detail.key,e.detail.value)}}
    ></ls-admin-load-action>`},lf={type:`load`,cards:!0,topics:[`now`,`target`,`action`,`power`,`advanced`],topicSpecs:{now:{wide:!0,bare:!0},advanced:{help:H(`advanced`)}},fields:[{key:`name`,control:`text`,topic:`target`,label:B(`name`),clearable:!1},{key:`entity_id`,control:`sensor`,topic:`target`,label:B(`entity_id`),filter:I(V(`entity_id`)),secondary:`entity_id`,help:H(`entity_id`)},{key:`tier_id`,control:`choice`,topic:`target`,label:B(`tier_id`),choices:`tiers`,display:`badged`},{key:`order`,control:`number`,topic:`target`,label:B(`order`),...F(V(`order`)),help:H(`order`)},{key:`power_entity`,control:`sensor`,topic:`power`,label:B(`power_entity`),filter:I(V(`power_entity`)),display:`chip`,help:H(`power_entity`)},{key:`current_entity`,control:`sensor`,topic:`power`,label:B(`current_entity`),filter:I(V(`current_entity`)),visible:(e,t)=>k(t.power_entity)},{key:`rated_w`,control:`number`,topic:`power`,label:B(`rated_w`),...F(V(`rated_w`)),help:H(`rated_w`)},of(`surge_factor`,{help:H(`surge_factor`)}),of(`min_on_s`,{pair:!0}),of(`min_off_s`,{pair:!0,help:H(`min_times`)}),{key:`related_entities`,control:`sensor`,multiple:!0,topic:`advanced`,advanced:!0,label:B(`related_entities`),default:V(`related_entities`).default,display:`chips`,addLabel:`admin.picker.add_entity`},{key:`override_allowed`,control:`toggle`,topic:`advanced`,advanced:!0,label:B(`override_allowed`),default:V(`override_allowed`).default,help:H(`override_allowed`)}],special:[sf,cf]},uf=N.options,df=e=>`admin.field.options.${e}`,ff=e=>uf[e]??{},pf=e=>`admin.help.options.${e}`,mf=(e,t,n={})=>({key:e,control:`number`,topic:t,label:df(e),...F(ff(e)),...n}),hf=e=>({key:e,control:`number`,multiple:!0,topic:`choices`,label:df(e),unit:`min`,...F({default:ff(e).default}),display:`chips`,addLabel:`admin.picker.add`,help:pf(e)}),gf={type:`options`,cards:!0,topics:[`limits`,`house_load`,`choices`,`notifications`,`advanced`],topicSpecs:{advanced:{help:pf(`advanced`)}},fields:[mf(`margin_w`,`limits`,{help:pf(`margin_w`)}),mf(`battery_floor_pct`,`limits`,{visible:e=>e.has_battery,help:pf(`battery_floor_pct`)}),mf(`nominal_v`,`limits`,{default:e=>e.nominal_v_default,help:pf(`nominal_v`)}),hf(`override_durations_min`),hf(`pause_durations_min`),{key:`notify_targets`,control:`sensor`,multiple:!0,topic:`notifications`,label:df(`notify_targets`),filter:I(ff(`notify_targets`)),default:ff(`notify_targets`).default,addLabel:`admin.picker.add`},mf(`notify_rate_limit_s`,`notifications`),{key:`house_load.mode`,control:`choice`,topic:`house_load`,label:df(`house_load.mode`),choices:uc(`house_load_mode`,N.options[`house_load.mode`].choices),default:N.options[`house_load.mode`].default,errorKeys:[`house_load`],help:pf(`house_load.mode`)},{key:`house_load.entity_id`,control:`sensor`,topic:`house_load`,label:df(`house_load.entity_id`),filter:I(ff(`house_load.entity_id`)),display:`chip`,visible:(e,t)=>A(t,`house_load.mode`)===`measured`,errorKeys:[`house_load.entity_id`,`house_load`]},mf(`restore_gap_s`,`advanced`,{advanced:!0}),mf(`settle_s`,`advanced`,{advanced:!0}),mf(`slow_sensor_warn_s`,`advanced`,{advanced:!0})]},U=`battery.inverter_limit_w`,W=`battery.inverter_limit_entity`,_f=`battery.inverter_output_entity`,ep=[`soc_entity`,`voltage_entity`,`power_entity`,`capacity_entity`],tp=`￼`,np=N.source;b(`ls-admin-inverter`,class extends v{static{this.properties={env:{attribute:!1},chosen:{state:!0},suggestions:{state:!0}}}static{this.styles=[...C,o`
      :host {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .ls-caption {
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small, 0.875rem);
        font-weight: 500;
      }
      .ls-other-error {
        display: flex;
        gap: 6px;
        align-items: center;
        color: var(--ls-error);
        font-weight: 600;
        overflow-wrap: anywhere;
      }
      .ls-suggestion {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 10px 12px;
        background: rgba(var(--rgb-primary-color, 3, 169, 244), 0.1);
        border-radius: var(--ls-radius);
      }
      .ls-suggestion .ls-text {
        flex: 1 1 auto;
        min-inline-size: 0;
        overflow-wrap: anywhere;
      }
      .ls-suggestion ls-button {
        flex: none;
      }
    `]}constructor(){super(),this.seq=0,this.asked=null,this.chosen=null,this.suggestions=null}disconnectedCallback(){super.disconnectedCallback(),clearTimeout(this.timer),this.timer=void 0,this.seq++,this.asked=null}willUpdate(e){e.has(`env`)&&this.env!==void 0&&(this.lastReset!==this.env.resetKey&&(this.lastReset=this.env.resetKey,this.chosen=null),this.schedule())}sensors(){return ep.map(e=>A(this.env.item,`battery.${e}`)).filter(e=>typeof e==`string`&&e!==``)}schedule(){let e=this.sensors(),t=JSON.stringify(e);if(t===this.asked)return;let n=this.asked===null;this.asked=t,clearTimeout(this.timer);let r=++this.seq,i=()=>void this.ask(e,r);n?i():this.timer=setTimeout(i,400)}async ask(e,t){let{env:n}=this;if(n.entryId!==void 0)try{let r=await ma(n.hass,n.entryId,e);t===this.seq&&(this.suggestions=r)}catch{t===this.seq&&(this.suggestions=null)}}get mode(){return this.chosen??(k(A(this.env.item,W))?`number`:`sensor`)}emit(e,t){y(this,`ls-piece-update`,{key:e,value:t})}onMode(e){e.stopPropagation();let t=e.detail.value===`sensor`?`sensor`:`number`;if(t===this.mode)return;this.chosen=t;let n=t===`sensor`?U:W;k(A(this.env.item,n))||this.emit(n,null)}valueText(e){let{lang:t}=this.env,n=e=>new Intl.NumberFormat(t,{maximumFractionDigits:1}).format(e);return e>=1e3?`${n(e/1e3)} kW`:`${n(e)} W`}suggestion(e,t,n){let r=this.suggestions?.[e];if(!t||r==null)return _;let{env:i}=this,a=i.t(`admin.inverter.found`,{name:tp,value:this.valueText(r.value_w)}).split(tp);return g`<div class="ls-suggestion" data-suggestion=${e}>
      <span aria-hidden="true">💡</span>
      <span class="ls-text">${a[0]}<strong>${P(r.name)}</strong>${a.slice(1).join(tp)}</span>
      <ls-button
        variant="outlined"
        .label=${i.t(`admin.inverter.use_it`)}
        .accessibleLabel=${i.t(`admin.inverter.use_it_named`,{name:P(r.name)})}
        @click=${()=>n(r)}
      ></ls-button>
    </div>`}async focusTarget(e){return await this.updateComplete,e!==U&&e!==W?e===_f?this.shadowRoot.querySelector(`[data-output]`):null:this.shadowRoot.querySelector(`[data-limit]`)}otherError(e,t){let n=t(e===`number`?W:U);return n===``?_:g`<div class="ls-other-error" role="alert"><span aria-hidden="true">⚠</span><span>${n}</span></div>`}render(){let{env:e}=this;if(e===void 0)return _;let{t,lang:n}=e,r=this.mode,i=A(e.item,U),a=A(e.item,W),o=A(e.item,_f),s=r=>{let i=e.errors?.[r],a=r===U?{scale:1e3,unit:`kW`}:{};return i===void 0?``:D(t,i,e.errorLimits?.[r],{...a,lang:n})},c=k(i)&&k(a),l=(e,t)=>{e.stopPropagation();let n=e.detail.value;this.emit(t,k(n)?null:n)};return g`${c?g`<ls-alert tone="warning" quiet .text=${t(`admin.inverter.no_limit`)}></ls-alert>`:_}
      <div class="ls-caption">${t(`admin.field.source.battery.inverter_max_output`)}</div>
      <ls-segmented
        .label=${t(`admin.field.source.battery.inverter_max_output`)}
        .value=${r}
        .options=${[{value:`number`,label:t(`admin.inverter.mode_number`)},{value:`sensor`,label:t(`admin.inverter.mode_sensor`)}]}
        @ls-segmented-change=${this.onMode}
      ></ls-segmented>
      ${this.otherError(r,s)}
      ${r===`number`?g`<ls-admin-field
              data-limit
              data-field=${U}
              control="number"
              .labelHidden=${!0}
              .label=${t(`admin.field.source.battery.inverter_max_output`)}
              .value=${i===void 0?null:i}
              .unit=${`kW`}
              .scale=${1e3}
              .step=${`0.1`}
              .help=${t(`admin.help.source.battery.inverter_limit`)}
              .error=${s(U)}
              ?data-invalid=${s(U)!==``}
              .t=${t}
              .lang=${n}
              .resetKey=${e.resetKey}
              @ls-field-change=${e=>l(e,U)}
            ></ls-admin-field>`:g`<ls-admin-entity-picker
              data-limit
              data-field=${W}
              .labelHidden=${!0}
              .hass=${e.hass}
              .filter=${I(np[W]??{})}
              .usedBy=${{}}
              .value=${k(a)?null:a}
              .label=${t(`admin.field.source.battery.inverter_max_output`)}
              .help=${t(`admin.help.source.battery.inverter_limit`)}
              .error=${s(W)}
              ?data-invalid=${s(W)!==``}
              .t=${t}
              .lang=${n}
              @ls-field-change=${e=>l(e,W)}
            ></ls-admin-entity-picker>`}
      ${this.suggestion(`max_output`,k(r===`number`?i:a),e=>r===`number`?this.emit(U,Math.round(e.value_w/100)*100):this.emit(W,e.entity_id))}
      <ls-admin-entity-picker
        data-output
        data-field=${_f}
        .hass=${e.hass}
        .filter=${I(np[_f]??{})}
        .usedBy=${{}}
        .value=${k(o)?null:o}
        .label=${t(`admin.field.source.battery.inverter_output_entity`)}
        .help=${t(`admin.help.source.battery.inverter_output`)}
        .error=${s(_f)}
        ?data-invalid=${s(_f)!==``}
        .t=${t}
        .lang=${n}
        @ls-field-change=${e=>l(e,_f)}
      ></ls-admin-entity-picker>
      ${this.suggestion(`output_power`,k(o),e=>this.emit(_f,e.entity_id))}`}});function G(e){return{stored:e.stored,working:{options:e.working.options,sources:{...e.working.sources},input_groups:{...e.working.input_groups},tiers:{...e.working.tiers},loads:{...e.working.loads}},added:{...e.added},removed:new Set(e.removed),removalSets:{...e.removalSets},addedWith:{...e.addedWith}}}function rp(e,t){let n=O(e,t);n!==void 0&&delete e.working[n][t],delete e.added[t],delete e.addedWith[t]}function ip(e,t,n){if(n!==void 0){let[r,i]=t.split(`.`,2);if(i===void 0||r===void 0)return{...e,[t]:structuredClone(n)};let a=e[r],o=typeof a==`object`&&a&&!Array.isArray(a)?a:{};return{...e,[r]:{...o,[i]:structuredClone(n)}}}return j(e,t,null)}var ap={tiers:`allowed_sources`,input_groups:`members`};function op(e,t){let n={};for(let r of[`tiers`,`input_groups`]){let i=ap[r];for(let[a,o]of Object.entries(e.working[r])){let s=Array.isArray(o[i])?o[i]:[],c=s.indexOf(t);c<0||(n[a]={key:i,index:c},e.working[r][a]={...o,[i]:s.filter(e=>e!==t)})}}return n}function sp(e,t,n){for(let r of n.items){if(r.op!==`add`||!(r.id in e.added))continue;let n=O(e,r.id);if(n===void 0)continue;let i=up(r.data).filter(e=>e!==t);up(e.working[n][r.id]).every(e=>e===t||i.includes(e))&&rp(e,r.id)}for(let[t,r]of Object.entries(n.keys)){let n=O(e,t);if(n===void 0)continue;let i=e.working[n][t];for(let[e,{before:t,after:n}]of Object.entries(r))mo(A(i,e),n)&&(i=ip(i,e,t));e.working[n][t]=i}}function cp(e,t){let n=e.addedWith[t];n!==void 0&&sp(e,t,n);for(let n of Object.keys(op(e,t))){let t=e.working.input_groups[n];t!==void 0&&n in e.added&&new Set(up(t)).size<2&&rp(e,n)}rp(e,t)}function lp(e,t){let n=e;for(let[e,r]of Object.entries(t.set))n=j(n,e,r);for(let e of t.unset)n=j(n,e,null);return n}var up=e=>Array.isArray(e?.members)?e.members.map(String):[],dp=e=>typeof e?.level==`number`?e.level:0;function fp(e,t){let n=G(e),r=M(),i=Object.values(e.working.tiers).map(dp);return n.working.tiers[r]={name:``,level:i.length===0?1:Math.max(...i)+1,allowed_sources:[...t.tier_default_sources]},n.added[r]=`tier`,[n,r]}function pp(e,t){let n=G(e),r=M();return n.working.loads[r]={entity_id:``,tier_id:t,name:``},n.added[r]=`load`,[n,r]}var mp=(e,t)=>[...Object.keys(t.set),...t.unset].filter(t=>e!==`input_groups`||t!==`members`);function hp(e,t){for(let n of t.items){if(n.op!==`update`)continue;if(e.removed.has(n.id))return n.id;let t=O(e,n.id),r=t===void 0?void 0:e.stored[t][n.id];if(t===void 0||r===void 0)continue;let i=e.working[t][n.id];if(mp(t,n).some(e=>!mo(A(i,e),A(r,e))))return n.id}}function gp(e,t,n){if(hp(e,n)!==void 0)return e;let r=G(e);if(r.working.sources[t]=structuredClone(n.data),r.added[t]=`source`,n.items.length===0)return r;let i={items:structuredClone(n.items),keys:{}};for(let e of n.items){if(e.op===`add`){let[,t]=fo.find(([t])=>t===e.type);r.working[t][e.id]=structuredClone(e.data),r.added[e.id]=e.type;continue}let n=O(r,e.id);if(e.op===`remove`||n===void 0)continue;let a=r.working[n][e.id],o=mp(n,e),s=lp(a,{op:`update`,id:e.id,set:Object.fromEntries(Object.entries(e.set).filter(([e])=>o.includes(e))),unset:e.unset.filter(e=>o.includes(e))});n===`input_groups`&&`members`in e.set&&!up(s).includes(t)&&(s={...s,members:[...up(s),t]}),r.working[n][e.id]=s;let c=i.keys[e.id]??={};for(let e of o){let t=c[e],n={},r=t===void 0?A(a,e):t.before,i=A(s,e);r!==void 0&&(n.before=structuredClone(r)),i!==void 0&&(n.after=structuredClone(i)),c[e]=n}}return r.addedWith[t]=i,r}function _p(e,t,n){let r=G(e);return r.working.input_groups[t]=structuredClone(n),r.added[t]=`input_group`,r}function em(e,t,n){let r=e.working.input_groups[t];if(r===void 0)return e;let i=G(e);return i.working.input_groups[t]={...r,members:n(up(r))},i}function tm(e,t,n){return em(e,t,e=>e.includes(n)?e:[...e,n])}function nm(e,t,n){return em(e,t,e=>e.filter(e=>e!==n))}function rm(e,t,n,r,i,a){return _p(e,t,{name:a,members:[n,r],mode:`manual`,input_present:i})}function im(e,t){let n=t=>t.filter(([t])=>!e.removed.has(t)),r=n(Object.entries(e.working.tiers)).filter(([,e])=>Array.isArray(e.allowed_sources)&&e.allowed_sources.includes(t)).map(([e])=>e),i=n(Object.entries(e.working.input_groups)).filter(([,e])=>up(e).includes(t)),a=i.filter(([,e])=>new Set(up(e).filter(e=>e!==t)).size<2).map(([e])=>e);return{tiers:r,groups:i.map(([e])=>e),dissolving:a}}var am=e=>typeof e?.order==`number`?e.order:0;function om(e,t,n,r){let i=G(e),a={...e.working.loads[t]??{}};if(r.isNew){a={...a,...structuredClone(n.defaults)},n.power_entity!==null&&(a.power_entity=n.power_entity),a.related_entities=[...n.related_entities];let r=a.tier_id,i=Object.entries(e.working.loads).filter(([n,i])=>n!==t&&n in e.added&&i.tier_id===r),o=i.length===0?0:Math.max(...i.map(([,e])=>am(e)))+1;a.order=Math.max(n.next_order??1,o)}else a=j(a,`power_entity`,n.power_entity),a=j(a,`current_entity`,null),a=j(a,`related_entities`,[...n.related_entities]);let o=!1,s=a.action,c=typeof s==`object`&&s?s.kind:void 0;return c===void 0?n.default_action!==null&&(a.action={...n.default_action}):typeof c==`string`&&n.kinds.includes(c)||(o=!0,n.default_action===null?delete a.action:a.action={...n.default_action}),i.working.loads[t]=a,{draft:i,actionReset:o}}function sm(e,t){let n=G(e),r=t.map(t=>dp(e.working.tiers[t])).sort((e,t)=>e-t);return t.forEach((t,i)=>{let a=e.working.tiers[t];a!==void 0&&(n.working.tiers[t]={...a,level:r[i]})}),n}function cm(e,t,n){let r=Object.entries(e.working.tiers).filter(([t])=>!e.removed.has(t)).sort(([,e],[,t])=>dp(e)-dp(t)).map(([e])=>e),i=r.indexOf(t),a=i+n;if(i<0||a<0||a>=r.length)return e;let o=[...r];return[o[i],o[a]]=[o[a],o[i]],sm(e,o)}function lm(e,t){return Object.entries(e.working.loads).filter(([n,r])=>r.tier_id===t&&!e.removed.has(n)).map(([e])=>e)}var um=e=>typeof e==`object`&&`removeGroups`in e;function dm(e,t,n){let r=G(e),i={moved:{},removed:[t]};if(t in e.working.tiers&&n!==void 0&&!um(n))for(let a of lm(e,t)){let t=e.working.loads[a];n===`remove-loads`?i.removed.push(a):(i.moved[a]=String(t.tier_id),r.working.loads[a]={...t,tier_id:n.moveTo})}if(t in e.working.sources){let a=um(n)?n.removeGroups:[];if(t in e.added)cp(r,t);else{let e=op(r,t);Object.keys(e).length>0&&(i.pulled=e)}for(let e of a)e in r.working.input_groups&&!i.removed.includes(e)&&i.removed.push(e)}for(let e of i.removed)e in r.added?rp(r,e):O(r,e)!==void 0&&r.removed.add(e);return r.removalSets[t]=i,r}function fm(e,t){let n=e.removalSets[t];if(n===void 0||!e.removed.has(t))return e;let r=G(e);for(let e of n.removed)r.removed.delete(e);for(let[e,t]of Object.entries(n.moved)){let n=r.working.loads[e];n!==void 0&&(r.working.loads[e]={...n,tier_id:t})}for(let[e,{key:i,index:a}]of Object.entries(n.pulled??{})){let n=O(r,e),o=n===void 0?void 0:r.working[n][e];if(n===void 0||o===void 0)continue;let s=Array.isArray(o[i])?[...o[i]]:[];s.includes(t)||(s.splice(Math.min(a,s.length),0,t),r.working[n][e]={...o,[i]:s})}return delete r.removalSets[t],r}function pm(e,t){let n=G(e),r=O(e,t);return r===void 0||(r===`sources`&&t in e.added?cp(n,t):t in e.added?rp(n,t):t in e.stored[r]&&(n.working[r][t]=structuredClone(e.stored[r][t]))),n}function mm(e){return po(e.stored)}function hm(e){return JSON.stringify({v:2,base_revision:e.stored.revision,working:e.working,added:e.added,removed:[...e.removed],removalSets:e.removalSets,addedWith:e.addedWith})}var K=e=>typeof e==`object`&&!!e&&!Array.isArray(e);function gm(e,t){if(t===null)return null;let n;try{n=JSON.parse(t)}catch{return null}if(!K(n)||n.v!==2)return null;let r=n.working;return typeof n.base_revision!=`string`||!K(r)||!K(r.options)||!K(r.sources)||!K(r.input_groups)||!K(r.tiers)||!K(r.loads)||!K(n.added)||!Array.isArray(n.removed)||!K(n.removalSets)||!K(n.addedWith)?null:n.base_revision===e.revision?{draft:{stored:e,working:r,added:n.added,removed:new Set(n.removed),removalSets:n.removalSets,addedWith:n.addedWith}}:{stale:!0}}var _m=`none`,eh=[`sensor`,`binary_sensor`],th=[`grid`,`generator`];b(`ls-admin-shared-input`,class extends v{static{this.properties={env:{attribute:!1},help:{type:String},forming:{state:!0},leaving:{state:!0},busy:{state:!0},failed:{state:!0}}}static{this.styles=[...C,o`
      :host {
        display: block;
      }
      label {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      select,
      button {
        box-sizing: border-box;
        min-block-size: 48px;
        min-inline-size: 48px;
        padding-inline: 12px;
        font: inherit;
        color: var(--ls-text);
        background: var(--ls-surface);
        border: 1px solid var(--ls-divider);
        border-radius: var(--ls-radius);
      }
      button {
        cursor: pointer;
      }
      select:focus-visible,
      button:focus-visible {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
      .ls-help {
        margin: 4px 0 0;
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small, 0.875rem);
      }
      .ls-block {
        margin-block-start: 8px;
      }
      .ls-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin-block-start: 8px;
      }
      .ls-status,
      .ls-error {
        padding-block: 4px;
        overflow-wrap: anywhere;
      }
      .ls-error {
        color: var(--ls-error);
      }
    `]}constructor(){super(),this.seq=0,this.help=``,this.forming=null,this.leaving=!1,this.busy=!1,this.failed=!1}willUpdate(e){e.has(`env`)&&this.env!==void 0&&this.lastReset!==this.env.resetKey&&(this.lastReset=this.env.resetKey,this.cancel())}cancel(){this.seq++,this.forming=null,this.leaving=!1,this.busy=!1,this.failed=!1}get live(){return Object.entries(this.env.draft.working.input_groups).filter(([e])=>!this.env.draft.removed.has(e))}get own(){return this.live.find(([,e])=>ic(e).includes(this.env.id))?.[0]}options(){let{env:e}=this,t=[{value:_m,label:e.t(`admin.settings.shared.none`)}],n=this.own,r=e.draft.working.sources,i=e=>e.map(e=>P(rc(e,r[e]))).join(`, `);if(n!==void 0){let r=ic(e.draft.working.input_groups[n]).filter(t=>t!==e.id);return t.push({value:`join:${n}`,label:e.t(`admin.settings.shared.form`,{name:i(r)})}),t}for(let[n,r]of this.live)t.push({value:`join:${n}`,label:e.t(`admin.settings.shared.join`,{name:P(rc(n,r))})});let a=new Set(this.live.flatMap(([,e])=>ic(e)));for(let[n,i]of Object.entries(r))n===e.id||e.draft.removed.has(n)||a.has(n)||th.includes(String(i.kind))&&t.push({value:`form:${n}`,label:e.t(`admin.settings.shared.form`,{name:P(rc(n,i))})});return t}commit(e){y(this,`ls-draft-edit`,{draft:e})}onSelect(e){let t=e.target.value,{env:n}=this;this.cancel();let r=this.own;if(t===_m){if(r===void 0)return;let e=ic(n.draft.working.input_groups[r]).filter(e=>e!==n.id);if(new Set(e).size<2){this.leaving=!0,this.updateComplete.then(()=>this.renderRoot.querySelector(`button[data-action=remove-group]`)?.focus());return}return this.commit(nm(n.draft,r,n.id))}t.startsWith(`join:`)?r===void 0&&this.commit(tm(n.draft,t.slice(5),n.id)):t.startsWith(`form:`)&&(this.forming=t.slice(5))}onRemoveGroup(){let e=this.own;this.cancel(),e!==void 0&&this.commit(dm(this.env.draft,e))}keepGroup(){this.cancel(),this.updateComplete.then(()=>this.renderRoot.querySelector(`select`)?.focus())}eligible(e){let{draft:t,id:n}=this.env,r=new Set(this.live.flatMap(([,e])=>ic(e)));return e in t.working.sources&&!t.removed.has(e)&&!t.removed.has(n)&&!r.has(e)&&!r.has(n)}async onInput(e){e.stopPropagation();let t=++this.seq;this.busy=!1,this.failed=!1;let n=e.detail.value,{env:r}=this,i=this.forming;if(i===null||typeof n!=`string`||n===``||r.entryId===void 0)return;let a=[i,r.id].map(e=>({id:e,kind:r.draft.working.sources[e]?.kind})).filter(e=>th.includes(String(e.kind)));this.busy=!0;try{let e=await ga(r.hass,r.entryId,{members:a,input_entity:n});if(t!==this.seq)return;if(this.busy=!1,e.input_present===null){this.failed=!0;return}if(!this.eligible(i)){this.forming=null;return}let o=this.env.draft.working.sources,s=`${rc(i,o[i])} / ${rc(r.id,o[r.id])}`;this.forming=null,this.commit(rm(this.env.draft,M(),i,r.id,e.input_present,s))}catch{if(t!==this.seq)return;this.busy=!1,this.failed=!0}}get value(){let e=this.own;return this.forming===null?e===void 0?_m:`join:${e}`:`form:${this.forming}`}updated(){let e=this.renderRoot.querySelector(`select`);e!==null&&(e.value=this.value)}render(){let{env:e}=this;if(e===void 0)return _;let t=this.value,n=this.options();return g`<label>
        <span>${e.t(`admin.field.source.group`)}</span>
        <select data-field="shared" @change=${this.onSelect}>
          ${n.map(e=>g`<option value=${e.value} ?selected=${e.value===t}>${e.label}</option>`)}
        </select>
      </label>
      ${this.help===``?_:g`<p class="ls-help">${this.help}</p>`}
      ${this.forming===null?_:g`<ls-admin-entity-picker
              class="ls-block"
              .hass=${e.hass}
              .filter=${{domains:eh}}
              .usedBy=${e.usedBy??{}}
              .value=${null}
              .label=${e.t(`admin.settings.input_sensor`)}
              .error=${``}
              .t=${e.t}
              .lang=${e.lang}
              @ls-field-change=${this.onInput}
            ></ls-admin-entity-picker>`}
      ${this.busy?g`<div class="ls-status" role="status">${e.t(`admin.settings.working`)}</div>`:_}
      ${this.failed?g`<div class="ls-error" role="alert">${D(e.t,`infer_failed`)}</div>`:_}
      ${this.leaving?g`<div class="ls-block" role="alert">
              <p>${e.t(`admin.settings.group_must_go`)}</p>
              <div class="ls-actions">
                <button type="button" data-action="remove-group" @click=${this.onRemoveGroup}>
                  ${e.t(`admin.settings.remove_group`)}
                </button>
                <button type="button" data-action="keep-group" @click=${this.keepGroup}>
                  ${e.t(`admin.action.cancel`)}
                </button>
              </div>
            </div>`:_}`}}),b(`ls-admin-roles`,class extends v{static{this.properties={roles:{attribute:!1},reversible:{attribute:!1},hass:{attribute:!1},t:{attribute:!1},lang:{type:String}}}static{this.styles=[...C,o`
      :host {
        display: block;
      }
      ul {
        margin: 0;
        padding: 0;
        list-style: none;
      }
      li {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 4px 12px;
        min-block-size: 48px;
        padding-block: 4px;
        border-block-end: 1px solid var(--ls-divider);
      }
      li:last-child {
        border-block-end: none;
      }
      .ls-sensor {
        flex: 1 1 14em;
        min-inline-size: 0;
        overflow-wrap: anywhere;
      }
      .ls-role {
        display: block;
        color: var(--ls-secondary-text, var(--ls-text));
      }
      .ls-reading {
        overflow-wrap: anywhere;
      }
      button {
        box-sizing: border-box;
        min-block-size: 48px;
        min-inline-size: 48px;
        padding-inline: 12px;
        font: inherit;
        color: var(--ls-text);
        background: var(--ls-surface);
        border: 1px solid var(--ls-divider);
        border-radius: var(--ls-radius);
        cursor: pointer;
      }
      button[aria-pressed="true"] {
        border-color: var(--ls-accent);
        border-width: 2px;
        font-weight: 600;
      }
      button:focus-visible {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
    `]}constructor(){super(),this.roles=[],this.reversible=[],this.t=e=>e,this.lang=`en`}roleText(e){let t=`admin.settings.role.${e}`,n=this.t(t);return n===t?e:n}render(){return this.roles.length===0?_:g`<ul>
      ${this.roles.map(e=>{let t=e.sign===-1,n=this.hass?.states[e.entity_id]!==void 0,r=n?ms(this.hass,e.entity_id):e.entity_id;return g`<li>
          <span class="ls-sensor">
            <bdi>${r}</bdi>
            <span class="ls-role">${this.roleText(e.role)}</span>
            ${n?g`<bdi class="ls-role ls-id">${e.entity_id}</bdi>`:_}
          </span>
          ${e.text===``?_:g`<span class="ls-reading"><bdi>${e.text}</bdi></span>`}
          ${this.reversible.includes(e.entity_id)?g`<button
                  type="button"
                  data-action="reverse"
                  data-entity=${e.entity_id}
                  aria-label=${`${this.t(`admin.settings.reverse_direction`)}: ${r}`}
                  aria-pressed=${t?`true`:`false`}
                  @click=${()=>y(this,`ls-reverse`,{entity_id:e.entity_id,sign:t?1:-1})}
                >
                  ${this.t(`admin.settings.reverse_direction`)}
                </button>`:_}
        </li>`})}
    </ul>`}});var nh=[`flow`,`evidence`,`voltage`,`battery`,`solar_entities`],rh=[`flow`,`battery_power`],ih=N.source.sensors??{},ah=e=>typeof e==`object`&&!!e&&!Array.isArray(e),oh=(e,t)=>e.length===t.length&&e.every(e=>t.includes(e));b(`ls-admin-source-sensors`,class extends v{static{this.properties={env:{attribute:!1},help:{type:String},chosen:{state:!0},answer:{state:!0},errors:{state:!0},errorSensor:{state:!0},failed:{state:!0},busy:{state:!0},stateMap:{state:!0},live:{state:!0}}}static{this.styles=[...C,o`
      :host {
        display: block;
      }
      .ls-stale,
      .ls-actions,
      .ls-notes {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        padding-block: 4px;
      }
      .ls-notes {
        flex-direction: column;
        align-items: stretch;
      }
      .ls-notes p {
        margin: 0;
      }
      .ls-error {
        color: var(--ls-error);
        padding-block: 4px;
        overflow-wrap: anywhere;
      }
      button {
        box-sizing: border-box;
        min-block-size: 48px;
        min-inline-size: 48px;
        padding-inline: 16px;
        font: inherit;
        color: var(--ls-text);
        background: var(--ls-surface);
        border: 1px solid var(--ls-divider);
        border-radius: var(--ls-radius);
        cursor: pointer;
      }
      button:disabled {
        cursor: default;
        opacity: 0.6;
      }
      button:focus-visible {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
    `]}constructor(){super(),this.applied=null,this.lastBase=``,this.seq=0,this.lastEntities=[],this.help=``,this.chosen=null,this.answer=null,this.errors=[],this.errorSensor=null,this.failed=!1,this.busy=!1,this.stateMap={},this.live={values:{},failed:{}}}get base(){return this.env===void 0?[]:[...new Set(hu(this.env.item).map(e=>e.entity_id))]}get valueText(){let e={};for(let t of this.list)if(this.live.failed[t])e[t]=`⚠ ${this.env.t(`admin.live.unavailable`)}`;else{let n=this.live.values[t]?.text;n!==void 0&&n!==``&&(e[t]=n)}return e}get liveEntities(){let e=new Map(hu(this.env.item).map(e=>[e.entity_id,e.sign])),t=this.list.map(t=>{let n=e.get(t);return n===void 0?{entity_id:t}:{entity_id:t,sign:n}});return JSON.stringify(t)!==JSON.stringify(this.lastEntities)&&(this.lastEntities=t),this.lastEntities}get list(){return this.chosen??this.base}get stale(){return this.chosen!==null&&!oh(this.chosen,this.applied??this.base)}clear(){this.chosen=null,this.answer=null,this.errors=[],this.errorSensor=null,this.failed=!1,this.stateMap={},this.applied=null,this.busy=!1,this.seq++}willUpdate(e){if(!e.has(`env`)||this.env===void 0)return;if(this.lastReset!==this.env.resetKey){this.lastReset=this.env.resetKey,this.lastBase=this.base.join(`
`),this.clear();return}let t=this.base.join(`
`);if(t===this.lastBase)return;this.lastBase=t;let n=this.applied!==null&&oh(this.applied,this.base)&&this.answer!==null,r=this.answer;this.clear(),n&&(this.answer=r)}group(){let{working:e}=this.env.draft;return Object.values(e.input_groups).find(e=>Array.isArray(e.members)&&e.members.includes(this.env.id))}async run(){let{env:e}=this;if(e.entryId===void 0)return;let t=this.group(),n=this.list,r={kind:String(e.item.kind),name:typeof e.item.name==`string`?e.item.name:``,entity_ids:n,source_id:e.id,current:e.item,...t===void 0?{}:{group:t},...Object.keys(this.stateMap).length===0?{}:{state_map:this.stateMap}},i=++this.seq;this.busy=!0,this.failed=!1;try{let t=await ha(e.hass,e.entryId,r);if(i!==this.seq)return;if(this.busy=!1,fa(t)){this.errors=Object.values(t.errors),this.errorSensor=t.sensor,this.answer=null;return}if(this.errors=[],this.errorSensor=null,this.answer=t,t.asks.length>0)return;this.applied=n,this.stage(t.data)}catch{if(i!==this.seq)return;this.busy=!1,this.failed=!0}}stage(e){for(let t of nh){let n=e[t],r=this.env.item[t];n==null?k(r)||y(this,`ls-piece-update`,{key:t,value:null}):mo(n,r)||y(this,`ls-piece-update`,{key:t,value:n})}}onPick(e){e.stopPropagation(),this.seq++,this.busy=!1;let t=e.detail.value;this.chosen=Array.isArray(t)?t.map(String):[],this.answer=null,this.errors=[],this.errorSensor=null,this.failed=!1,this.stateMap={}}onReverse(e){e.stopPropagation();let{entity_id:t,sign:n}=e.detail,r=this.env.item,i=r.flow,a=r.battery,o,s,c;if(ah(i)&&i.entity_id===t)[o,s,c]=[`flow`,`sign`,[`entity_id`]];else if(ah(a)&&a.power_entity===t)[o,s,c]=[`battery`,`power_sign`,[`soc_entity`,`voltage_entity`,`power_entity`]];else return;let l=r[o],u=this.env.draft.stored.sources[this.env.id]?.[o],d=ah(u)&&c.every(e=>u[e]===l[e])?u:l,f={...l,[s]:n};n===1&&!(s in d)&&delete f[s],this.answer!==null&&(this.answer={...this.answer,roles:this.answer.roles.map(e=>e.entity_id===t?{...e,sign:n}:e)}),y(this,`ls-piece-update`,{key:o,value:f})}onStateMap(e){e.stopPropagation(),this.stateMap=e.detail.value??{},this.run()}statusName(){let e=this.answer?.roles.find(e=>e.role===`status`)?.entity_id,t=this.answer?.data.evidence??this.env.item.evidence,n=Array.isArray(t)?t.find(e=>ah(e)&&e.role===`status`):void 0,r=ah(n)&&typeof n.entity_id==`string`?n.entity_id:void 0,i=e??r??this.list[0];if(i===void 0)return``;let a=this.env.hass.states[i]?.attributes.friendly_name;return typeof a==`string`&&a.trim()!==``?a:i}noteText(e){let t=`admin.settings.note.${e}`,n=this.env.t(t);return n===t?void 0:n}render(){if(this.env===void 0)return _;let{t:e,lang:t,hass:n}=this.env,r=this.env.item.kind===`solar`?{domains:[`sensor`]}:I(ih),i=this.answer,a=(i?.roles??[]).filter(e=>rh.includes(e.role)).map(e=>e.entity_id),o=[...i?.notes??[],...i?.warnings??[]].map(e=>this.noteText(e)).filter(e=>e!==void 0),s=i!==null&&i.asks.includes(`state_map`);return g`<ls-admin-entity-picker
        .hass=${n}
        .filter=${r}
        multiple
        .usedBy=${this.env.usedBy??{}}
        .value=${this.list}
        .valueText=${this.valueText}
        .addLabel=${e(`admin.picker.add_sensor`)}
        .label=${e(`admin.field.source.sensors`)}
        .help=${this.help}
        .error=${``}
        .t=${e}
        .lang=${t}
        @ls-field-change=${this.onPick}
      ></ls-admin-entity-picker>
      <ls-admin-live-value
        silent
        .hass=${n}
        .entities=${this.liveEntities}
        .t=${e}
        @ls-live-values=${e=>{e.stopPropagation(),this.live=e.detail}}
      ></ls-admin-live-value>
      ${this.stale?g`<div class="ls-stale">
              <span role="note">${e(`admin.settings.roles_stale`)}</span>
              <button type="button" data-action="work-out" ?disabled=${this.busy} @click=${()=>void this.run()}>
                ${e(`admin.settings.work_out_roles`)}
              </button>
            </div>`:_}
      ${this.errors.map(t=>g`<div class="ls-error" role="alert">
            ${D(e,t)}${this.errorSensor===null?_:g` <bdi>${this.errorSensor}</bdi>`}
          </div>`)}
      ${this.failed?g`<div class="ls-error" role="alert">${D(e,`infer_failed`)}</div>`:_}
      ${s?g`<ls-admin-state-map
              key="state_map"
              .label=${e(`admin.field.source.evidence:status.state_map`)}
              .sensorName=${this.statusName()}
              .states=${i.unmatched_states}
              .value=${this.stateMap}
              .choices=${this.env.ctx.status_values.map(t=>({value:t,label:e(`admin.field.choice.status_value.${t}`)}))}
              .t=${e}
              .lang=${t}
              @ls-piece-update=${this.onStateMap}
            ></ls-admin-state-map>`:_}
      ${i===null||a.length===0?_:g`<ls-admin-roles
              .roles=${i.roles}
              .reversible=${a}
              .hass=${n}
              .t=${e}
              .lang=${t}
              @ls-reverse=${this.onReverse}
            ></ls-admin-roles>`}
      ${o.length===0?_:g`<div class="ls-notes">${o.map(e=>g`<p role="note">${e}</p>`)}</div>`}`}});var sh=N.source,q=e=>`admin.field.source.${e}`,J=e=>sh[e]??{},ch=e=>e.ctx.band_unit??``,lh=e=>typeof e==`object`&&!!e&&!Array.isArray(e),uh=(e,t)=>lh(e[t]),dh=e=>(t,n)=>A(n,e)!==void 0,fh=[{value:1,label:`admin.field.choice.sign.normal`},{value:-1,label:`admin.field.choice.sign.reversed`}],Y=(e,t,n={})=>({key:e,control:`number`,topic:t,label:q(e),...F(J(e)),...n}),ph=(e,t={})=>({...Y(e,`generator`,t),unit:`min`,scale:60}),mh=(e,t,n={})=>Y(e,t,{unit:ch,visible:e=>e.has_battery,...n}),hh=(e,t,n={})=>({key:e,control:`sensor`,topic:t,label:q(e),filter:I(J(e)),...n}),X={advanced:!0},gh=`admin.settings.sub.how_it_starts`,_h=`admin.settings.sub.when_to_run`,eg=`admin.settings.more.limits`,tg=`admin.settings.more.runtimes`,ng=e=>`admin.help.source.${e}`,Z={pair:!0},rg=e=>Object.entries(e.draft.working.sources).filter(([t,n])=>t!==e.id&&!e.draft.removed.has(t)&&[`grid`,`generator`].includes(String(n.kind))).map(([e,t])=>({value:e,label:typeof t.name==`string`&&t.name!==``?t.name:e})),ig=e=>e.ctx.status_values.map(t=>({value:t,label:e.t(`admin.field.choice.status_value.${t}`)})),ag=e=>lh(e)?e:null,og=[`sensors`,`flow`,`evidence`,`voltage`,`battery`,`solar_entities`],sg=(e,t)=>({topic:`sensors`,key:`sensors`,errorKeys:og,refs:e,render:(e,n)=>g`<ls-admin-source-sensors
      .env=${e}
      .help=${t===void 0?``:e.t(t)}
      @ls-piece-update=${e=>{e.stopPropagation(),n(e.detail.key,e.detail.value)}}
    ></ls-admin-source-sensors>`}),cg={topic:`sensors`,key:`group`,errorKeys:[`group`],render:(e,t)=>g`<ls-admin-shared-input
      .env=${e}
      .help=${e.t(`admin.help.source.group`)}
      @ls-piece-update=${e=>{e.stopPropagation(),t(e.detail.key,e.detail.value)}}
    ></ls-admin-shared-input>`},lg=(e,t)=>{if(typeof t!=`string`)return``;let n=e.hass.states[t]?.attributes.friendly_name;return typeof n==`string`&&n.trim()!==``?n:t},ug=(e,t,n)=>({topic:`advanced`,key:e,errorKeys:n,advanced:!0,before:`flow.threshold`,refs:[e],visible:e=>A(e.item,`evidence:${t}.entity_id`)!==void 0,render:(n,r)=>g`<ls-admin-state-map
      .key=${e}
      .label=${n.t(q(e))}
      .sensorName=${lg(n,A(n.item,`evidence:${t}.entity_id`))}
      .hass=${n.hass}
      .entityId=${String(A(n.item,`evidence:${t}.entity_id`)??``)}
      .value=${ag(A(n.item,e))}
      .choices=${ig(n)}
      .t=${n.t}
      .lang=${n.lang}
      @ls-piece-update=${e=>{e.stopPropagation(),r(e.detail.key,e.detail.value)}}
    ></ls-admin-state-map>`}),dg=ug(`evidence:status.state_map`,`status`,[`status`,`state_map`]),fg=ug(`evidence:hint.state_map`,`hint`,[`hint`]),pg={topic:`generator`,key:`generator.starting`,errorKeys:[`starting`,`generator.starting`],refs:[`generator.starting`],sub:_h,more:tg,render:(e,t)=>{let n=A(e.item,`generator.starting`),r=lh(n)?n:{},i=typeof r.entity_id==`string`?r.entity_id:null;return g`<ls-admin-entity-picker
        .hass=${e.hass}
        .filter=${I(J(`generator.starting`))}
        .usedBy=${{}}
        .value=${i}
        .label=${e.t(q(`generator.starting`))}
        .error=${``}
        .t=${e.t}
        .lang=${e.lang}
        @ls-field-change=${e=>{e.stopPropagation();let n=e.detail.value,{state_map:i,...a}=r;t(`generator.starting`,k(n)?null:{...a,entity_id:n,role:`status`})}}
      ></ls-admin-entity-picker>
      ${i===null?_:g`<ls-admin-state-map
              key="state_map"
              .label=${e.t(q(`generator.starting.state_map`))}
              .sensorName=${lg(e,i)}
              .hass=${e.hass}
              .entityId=${i}
              .value=${ag(r.state_map)}
              .choices=${ig(e)}
              .t=${e.t}
              .lang=${e.lang}
              @ls-piece-update=${e=>{e.stopPropagation();let{state_map:n,...i}=r;t(`generator.starting`,e.detail.value===null?i:{...i,state_map:e.detail.value})}}
            ></ls-admin-state-map>`}`}},mg={key:`name`,control:`text`,topic:`sensors`,label:q(`name`),clearable:!1},hg=(e,t)=>new Intl.NumberFormat(e.lang,{maximumFractionDigits:1}).format(t),gg=e=>{let t=A(e.item,`cap.max_current_a`);if(typeof t!=`number`||t<=0)return;let n=A(e.item,`cap.target_pct`),r=typeof n==`number`?n:J(`cap.target_pct`).default;if(typeof r==`number`)return e.t(ng(`cap.target_pct`),{pct:hg(e,r),amps:hg(e,t*r/100)})},_g=(e,t)=>A(t,`cap.profile`)===`tolerant`,e_=(e,t)=>e.has_battery&&A(t,`cap.inverter_enforced`)===!0,t_=()=>[Y(`cap.max_current_a`,`limit`,{...Z,errorKeys:[`cap.max_current_a`,`max_current_a`,`cap`]}),Y(`cap.max_power_w`,`limit`,{...Z,placeholder:`admin.placeholder.no_limit`}),Y(`cap.target_pct`,`limit`,{help:gg}),{key:`cap.inverter_enforced`,control:`toggle`,topic:`limit`,label:q(`cap.inverter_enforced`),default:J(`cap.inverter_enforced`).default,visible:e=>e.has_battery},hh(`cap.inverter_limit_entity`,`limit`,{visible:e_,help:ng(`cap.inverter_limit_entity`)}),{key:`cap.profile`,control:`choice`,topic:`limit`,label:q(`cap.profile`),choices:uc(`cap_profile`,[`strict`,`tolerant`]),default:J(`cap.profile`).default,display:`segmented`,more:eg,help:ng(`cap.profile`)},Y(`cap.tolerant_over_pct`,`limit`,{...Z,more:eg,visible:_g,errorKeys:[`cap.tolerant_over_pct`,`tolerant_over_pct`,`cap`]}),Y(`cap.tolerant_duration_s`,`limit`,{...Z,more:eg,visible:_g})],n_={sub:_h},r_={sub:_h,more:`admin.settings.more.quiet`},i_={sub:_h,more:tg},a_=()=>[hh(`generator.output_entity`,`generator`,{sub:gh,secondary:`entity_id`,errorKeys:[`generator.output_entity`,`output`,`generator`]}),{key:`generator.output_mode`,control:`choice`,topic:`generator`,label:q(`generator.output_mode`),choices:uc(`output_mode`,[`hold`,`pulse`]),default:J(`generator.output_mode`).default,sub:gh,display:`segmented`,help:ng(`generator.output_mode`)},ph(`generator.warmup_s`,{sub:gh,help:ng(`generator.warmup_s`)}),mh(`generator.start_soc_below`,`generator`,{...n_,...Z}),mh(`generator.stop_soc_above`,`generator`,{...n_,...Z}),Y(`generator.start_load_above_w`,`generator`,{...n_,...Z}),Y(`generator.stop_load_below_w`,`generator`,{...n_,...Z}),{key:`generator.stop_when_source_available`,control:`choice`,topic:`generator`,label:q(`generator.stop_when_source_available`),choices:rg,...n_},{key:`generator.quiet_start`,control:`time`,topic:`generator`,label:q(`generator.quiet_start`),...r_,...Z},{key:`generator.quiet_end`,control:`time`,topic:`generator`,label:q(`generator.quiet_end`),...r_,...Z},mh(`generator.quiet_start_soc_below`,`generator`,{...r_,...Z}),Y(`generator.quiet_start_load_above_w`,`generator`,{...r_,...Z}),ph(`generator.min_run_s`,{...i_,...Z}),ph(`generator.max_run_s`,{...i_,...Z}),ph(`generator.cooldown_s`,{...i_,...Z}),ph(`generator.rest_s`,{...i_,...Z}),ph(`generator.fail_start_s`,{...i_,...Z}),ph(`generator.fail_stop_s`,{...i_,...Z}),hh(`generator.start_permission_entity`,`generator`,i_),{key:`generator.household_may_start`,control:`toggle`,topic:`generator`,label:q(`generator.household_may_start`),default:J(`generator.household_may_start`).default,help:ng(`generator.household_may_start`)}],o_=(e,t)=>({key:e,control:`choice`,topic:`advanced`,...X,label:q(e),choices:fh,default:J(e).default,...t===void 0?{}:{visible:t}}),s_=()=>{let e=(e,t)=>uh(t,`flow`),t=e=>({...Y(e,`advanced`,{...X,visible:dh(e)}),errorKeys:[e,`line_live`,`evidence`]}),n=(e,t,n)=>Y(e,`advanced`,{...X,visible:(e,t)=>uh(t,`voltage`),errorKeys:[e,...t],...n});return[Y(`flow.threshold`,`advanced`,{...X,visible:e}),o_(`flow.sign`,e),Y(`flow.max_age_s`,`advanced`,{...X,visible:e}),t(`evidence:line_live.threshold`),{key:`evidence:line_live.on_states`,control:`text`,multiple:!0,topic:`advanced`,...X,label:q(`evidence:line_live.on_states`),default:J(`evidence:line_live.on_states`).default,visible:dh(`evidence:line_live.on_states`),errorKeys:[`evidence:line_live.on_states`,`line_live`,`evidence`]},Y(`evidence:line_live.max_age_s`,`advanced`,{...X,visible:dh(`evidence:line_live.entity_id`),errorKeys:[`evidence:line_live.max_age_s`,`line_live`,`evidence`]}),hh(`evidence:hint.entity_id`,`advanced`,{...X,errorKeys:[`evidence:hint.entity_id`]}),n(`voltage.nominal_v`,[],{pair:`group`}),n(`voltage.min_v`,[`voltage`],{pair:`group`,help:ng(`voltage.min_v`)}),n(`voltage.pf_estimate`,[],{pair:`group`})]},c_=()=>[{...o_(`battery.power_sign`,dh(`battery.power_entity`)),errorKeys:[`battery.power_sign`]},Y(`battery.capacity_kwh`,`advanced`,{...X,errorKeys:[`battery.capacity_kwh`]})],l_={topic:`inverter`,key:`inverter`,errorKeys:[`battery.inverter_limit_w`,`battery.inverter_limit_entity`,`battery.inverter_output_entity`,`battery`],own:[`battery.inverter_limit_w`,`battery.inverter_limit_entity`,`battery.inverter_output_entity`],refs:[`battery.inverter_limit_w`,`battery.inverter_limit_entity`,`battery.inverter_output_entity`],render:(e,t)=>g`<ls-admin-inverter
      data-piece="inverter"
      .env=${e}
      @ls-piece-update=${e=>{e.stopPropagation(),t(e.detail.key,e.detail.value)}}
    ></ls-admin-inverter>`},u_={help:`admin.help.source.advanced`},d_=e=>{if(e===`solar`)return{type:`source`,cards:!0,topics:[`sensors`],fields:[mg],special:[sg([`solar_entities`],`admin.help.source.sensors_solar`)]};if(e===`battery`)return{type:`source`,cards:!0,topics:[`sensors`,`inverter`,`advanced`],topicSpecs:{advanced:{help:`admin.help.source.battery.advanced`}},fields:[mg,...c_()],special:[sg([`battery`]),l_]};let t=e===`generator`;return{type:`source`,cards:!0,topics:[`sensors`,`limit`,...t?[`generator`]:[],`advanced`],topicSpecs:{advanced:u_,...t?{generator:{gate:{key:`generator.output_entity`,label:`admin.settings.gate.generator`,helpOff:`admin.settings.gate.generator_off`}}}:{}},fields:[mg,...t_(),...t?a_():[],...s_()],special:[sg([`flow`,`evidence`,`voltage`],t?`admin.help.source.sensors_generator`:`admin.help.source.sensors_grid`),cg,...t?[pg]:[],dg,fg]}},f_={grid:d_(`grid`),generator:d_(`generator`),battery:d_(`battery`),solar:d_(`solar`)},p_=e=>typeof e==`string`?e:``,m_=e=>typeof e.order==`number`?e.order:1/0;b(`ls-admin-tier-devices`,class extends v{static{this.properties={env:{attribute:!1}}}static{this.styles=[S,o`
      :host {
        display: block;
        min-inline-size: 0;
      }
      .rows {
        display: flex;
        flex-direction: column;
      }
      .row + .row {
        border-block-start: 1px solid var(--ls-divider);
      }
      .row button {
        display: flex;
        align-items: center;
        gap: var(--ls-space-3, 12px);
        inline-size: 100%;
        box-sizing: border-box;
        min-block-size: 56px;
        padding-block: var(--ls-space-2, 8px);
        padding-inline: 0;
        color: inherit;
        font: inherit;
        text-align: start;
        background: transparent;
        border: 0;
        cursor: pointer;
      }
      .row button:focus-visible {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
      .icon {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex: none;
        inline-size: 28px;
        block-size: 28px;
        box-sizing: border-box;
        border-radius: 50%;
        background: color-mix(in srgb, var(--ls-accent) 16%, transparent);
        color: var(--ls-accent);
        --mdc-icon-size: 18px;
      }
      .icon.off {
        background: var(--ls-divider);
        color: var(--ls-text-secondary);
      }
      .icon.err {
        background: color-mix(in srgb, var(--ls-error) 16%, transparent);
        color: var(--ls-error);
      }
      .text {
        display: flex;
        flex-direction: column;
        flex: 1 1 auto;
        min-inline-size: 0;
      }
      .name {
        overflow-wrap: anywhere;
      }
      .line {
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small, 0.875rem);
        overflow-wrap: anywhere;
      }
      .chev {
        flex: none;
        color: var(--ls-text-secondary);
      }
      .chev:dir(rtl) {
        transform: scaleX(-1);
      }
      ls-button {
        margin-block-start: var(--ls-space-2, 8px);
      }
    `]}render(){if(this.env===void 0)return _;let{draft:e,id:t,t:n,lang:r,overview:i}=this.env,a=(this.env.now??new Date).getTime();return g`<div class="rows">
        ${Object.keys(e.working.loads).filter(n=>e.working.loads[n]?.tier_id===t&&!e.removed.has(n)).sort((t,n)=>{let[r,i]=[m_(e.working.loads[t]??{}),m_(e.working.loads[n]??{})];return r===i?0:r<i?-1:1}).map(t=>{let o=e.working.loads[t]??{},s=i?.loads.find(e=>e.id===t),c=s===void 0?void 0:fd(s,a,n,r),l=c===void 0?``:s?.state===`override`?`${c.word}${c.rest}`:c.word,u=p_(o.name)||p_(o.entity_id)||n(`admin.settings.new_load`);return g`<div class="row" data-load=${t}>
            <button type="button" @click=${()=>y(this,`ls-open-item`,{id:t})}>
              <span class="icon ${c===void 0?`off`:c.tone===`error`?`err`:``}"
                >${x(`mdi:power-plug`)}</span
              >
              <span class="text">
                <span class="name"><bdi>${u}</bdi></span>
                ${c===void 0?_:g`<span class="line"><bdi>${l}</bdi></span>`}
              </span>
              <span class="chev" aria-hidden="true">${x(`mdi:chevron-right`)}</span>
            </button>
          </div>`})}
      </div>
      <ls-button
        data-action="add-load"
        variant="outlined"
        .label=${n(`admin.settings.add_load`)}
        @click=${()=>y(this,`ls-add-load`,{tierId:t})}
      ></ls-button>`}}),b(`ls-admin-tier-preset`,class extends v{static{this.properties={env:{attribute:!1}}}static{this.styles=[...C,o`
      :host {
        display: block;
      }
      .ls-field {
        display: flex;
        flex-direction: column;
        gap: 4px;
        padding-block: 4px;
      }
      .ls-field-label {
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small, 0.875rem);
        font-weight: 500;
      }
      .ls-help {
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small, 0.875rem);
        overflow-wrap: anywhere;
      }
      select {
        box-sizing: border-box;
        min-block-size: 48px;
        padding-inline: 8px;
        font: inherit;
        color: var(--ls-text);
        background: var(--ls-surface);
        border: 1px solid var(--ls-divider);
        border-radius: var(--ls-radius);
      }
      select:focus-visible {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
    `]}get presets(){return this.env.ctx.presets}current(){let e=A(this.env.item,`shed_below`),t=A(this.env.item,`restore_above`);if(e==null&&t==null)return`none`;for(let[n,r]of Object.entries(this.presets))if(r[0]===e&&r[1]===t)return n;return`custom`}emitUpdate(e,t){y(this,`ls-piece-update`,{key:e,value:t})}onChange(e){let t=e.target.value;if(t===`custom`)return;let n=this.presets[t];this.emitUpdate(`shed_below`,n?.[0]??null),this.emitUpdate(`restore_above`,n?.[1]??null)}presetHelp(){let{t:e,lang:t}=this.env,n=Object.keys(this.presets).map(t=>e(`admin.field.choice.tier_preset.${t}`));return e(`admin.help.tier.preset`,{list:new Intl.ListFormat(t,{style:`short`,type:`unit`}).format(n)})}updated(){let e=this.shadowRoot?.querySelector(`select`);e&&this.env!==void 0&&(e.value=this.current())}render(){if(this.env===void 0)return _;let{t:e}=this.env,t=this.current(),n=[...Object.keys(this.presets),...t===`custom`?[`custom`]:[]];return g`<div class="ls-field">
      <label class="ls-field-label" for="preset">${e(`admin.field.tier.preset`)}</label>
      <select id="preset" aria-describedby="preset-help" @change=${this.onChange}>
        ${[`none`,...n].map(t=>g`<option value=${t}>${e(`admin.field.choice.tier_preset.${t}`)}</option>`)}
      </select>
      <div class="ls-help" id="preset-help">${this.presetHelp()}</div>
    </div>`}});var h_=N.tier,g_=e=>`admin.field.tier.${e}`,__=e=>h_[e]??{},e1=N.band_max,t1=e=>e.ctx.band_unit??``,n1=e=>`admin.help.tier.${e}`,r1={topic:`tier`,key:`position`,errorKeys:[],refs:[`level`],before:`allowed_sources`,render:e=>g`<div class="ls-readonly" data-position>
      <span class="ls-field-label">${e.t(`admin.field.tier.position`)}</span>
      <span class="ls-readonly-text"><bdi>${gu(e.draft,e.id,e.t,e.lang)}</bdi></span>
      <span class="ls-help">${e.t(n1(`position`))}</span>
    </div>`},i1={topic:`band`,key:`band_line`,errorKeys:[],visible:e=>gd(e.item,e.ctx,e.t,e.lang)!==``,render:e=>g`<p class="ls-band-line" data-band-line>${gd(e.item,e.ctx,e.t,e.lang)}.</p>`},a1={topic:`band`,key:`battery_note`,errorKeys:[],visible:e=>{let t=e.item.allowed_sources;return gd(e.item,e.ctx,e.t,e.lang)!==``&&!(Array.isArray(t)&&t.includes(`battery`))},render:(e,t)=>{let n=e.item.name,r=e.item.allowed_sources;return g`<ls-alert
      tone="info"
      role="note"
      data-battery-note
      .text=${e.t(`admin.settings.allow_battery_hint`,{name:typeof n==`string`&&n!==``?n:e.t(`admin.settings.new_tier`)})}
      .actionLabel=${e.t(`admin.settings.allow_battery`)}
      @ls-alert-action=${()=>t(`allowed_sources`,[...Array.isArray(r)?r:[],`battery`])}
    ></ls-alert>`}},o1={topic:`devices`,key:`devices`,errorKeys:[],render:e=>g`<ls-admin-tier-devices .env=${e}></ls-admin-tier-devices>`},s1={topic:`band`,key:`preset`,errorKeys:[`preset`],before:`shed_below`,visible:e=>e.ctx.has_battery&&e.ctx.band_unit===`%`,render:(e,t)=>g`<ls-admin-tier-preset
      .env=${e}
      @ls-piece-update=${e=>{e.stopPropagation(),t(e.detail.key,e.detail.value)}}
    ></ls-admin-tier-preset>`},c1=e=>({key:e,control:`number`,topic:`band`,pair:!0,label:g_(e),...F(__(e)),unit:t1,max:e=>e1[t1(e)]??0,visible:e=>e.has_battery}),l1={type:`tier`,cards:!0,topics:[`tier`,`band`,`devices`,`advanced`],topicSpecs:{advanced:{help:n1(`advanced`)}},fields:[{key:`name`,control:`text`,topic:`tier`,label:g_(`name`)},{key:`allowed_sources`,control:`choice`,multiple:!0,topic:`tier`,label:g_(`allowed_sources`),choices:`tier_sources`,display:`toggles`,help:n1(`allowed_sources`)},c1(`shed_below`),c1(`restore_above`),{key:`band_applies_on`,control:`choice`,multiple:!0,topic:`band`,more:`admin.settings.more.battery`,label:g_(`band_applies_on`),choices:`tier_sources`,display:`toggles`,default:__(`band_applies_on`).default,visible:e=>e.has_battery},{key:`permission_entity`,control:`sensor`,topic:`advanced`,advanced:!0,label:g_(`permission_entity`),filter:I(__(`permission_entity`))},{key:`surplus_min_w`,control:`number`,topic:`advanced`,advanced:!0,label:g_(`surplus_min_w`),...F(__(`surplus_min_w`)),visible:e=>e.has_solar},{key:`stale_policy`,control:`choice`,topic:`advanced`,advanced:!0,label:g_(`stale_policy`),choices:uc(`stale_policy`,N.tier.stale_policy.choices),display:`segmented`,default:__(`stale_policy`).default}],special:[r1,s1,i1,a1,o1]};function u1(e,t){return typeof e==`function`?e(t):e}function d1(e,t,n){let r=e.default;return typeof r==`function`?r(t,n):r}function f1(e,t,n){return e.visible===void 0||e.visible(t,n)}function p1(e,t){if(e===`options`)return gf;if(e===`tier`)return l1;if(e===`load`)return lf;if(e===`source`)return function(e){return f_[e]??f_.solar}(t.kind);if(e===`input_group`)return ol;throw Error(`no editor fields for ${e}`)}function m1(e,t,n){let r=p1(e,t),i=r.fields.filter(e=>f1(e,n,t)).map(e=>{let r={key:e.key},i=d1(e,n,t);return i!==void 0&&(r.default=i),e.clearable!==void 0&&(r.clearable=e.clearable),r});e===`load`&&i.push({key:`action`});for(let e of(r.special??[]).flatMap(e=>e.refs??[]))i.push({key:e});let a=new Set;return ns(e,i).filter(e=>!a.has(e.key)&&a.add(e.key))}var h1=[`grid`,`generator`,`battery`,`solar`],g1=[`source`,`input_group`,`tier`,`load`],_1=`admin.import.other_settings`,e0=e=>typeof e==`object`&&!!e&&!Array.isArray(e),t0=e=>typeof e==`string`?e:``,n0=(e,t,n)=>{let r=e=>n(e)===e?void 0:n(e),i=e===`source`?h1.map(e=>p1(`source`,{kind:e})):[p1(e,{})];for(let e of i){let n=e.fields.find(e=>e.key===t||(e.errorKeys??[]).includes(t)),i=n===void 0?void 0:r(n.label);if(n!==void 0&&i!==void 0){let e={label:i};return n.scale!==void 0&&(e.scale=n.scale),typeof n.unit==`string`&&(e.unit=n.unit),e}}let a=e=>e.startsWith(`${t}.`)||e.startsWith(`${t}:`);for(let t of i){let n=t.fields.filter(e=>a(e.key)),i=n.length===1?n[0]:void 0;if(i!==void 0){let e=r(i.label);if(e!==void 0)return{label:e}}let o=n[0]?.topic;if(o!==void 0){let t=r(`admin.settings.topic.${e}.${o}`);if(t!==void 0)return{label:t}}}for(let n of i){let i=(n.special??[]).find(e=>e.key===t||(e.refs??[]).some(e=>e===t||a(e)));if(i!==void 0){let t=r(`admin.settings.topic.${e}.${i.topic}`);if(t!==void 0)return{label:t}}}};function r0(e){let t={},n={},r=e0(e)&&Array.isArray(e.subentries)?e.subentries:[];for(let e of r){if(!e0(e)||t0(e.subentry_id)===``)continue;let r=t0(e.subentry_id),i=e0(e.data)?e.data:{},a=t0(i.name)||t0(i.entity_id);a!==``&&(t[r]=a);let o=t0(e.subentry_type);g1.includes(o)&&(n[r]=o)}return{titles:t,types:n}}var i0=`\0`;function a0(e,t){let{list:n,names:r,say:i}=t,a=()=>i(`admin.import.error.not_a_file`);switch(e.code){case`unsupported_version`:i(`admin.import.error.newer_version`);return;case`unknown_entities`:t.heading(),i(`admin.import.error.unknown_entities`,{entities:n(e.entity_ids??[],`id`)});return;case`id_clash`:{let o=r(e.ids);if(o.length===0)return a();t.heading(),i(`admin.import.error.id_clash`,{site:[{text:e.site??``,value:`site`}],names:n(o,`name`)});return}case`invalid_format`:{let o=r(e.ids);if(o.length===0)return a();t.heading(),i(`admin.import.error.retyped`,{names:n(o,`name`)});return}default:a()}}function o0(e,t,n,r={}){let i=r.lang??`en`,{diff:a}=e,o=e=>new Intl.ListFormat(i,{type:`unit`,style:`short`}).format(e),s=(e,r)=>{let i=[];for(let a of r){let r=n(e,a,t)?.label??t(_1);i.includes(r)||i.push(r)}return i},c=(e,t)=>o(s(e,t)),l=s(`options`,a.options),u=(e,n)=>({title:e.title,kind:t(`admin.import.kind.${e.type}`)===`admin.import.kind.${e.type}`?``:t(`admin.import.kind.${e.type}`),detail:n}),d={added:a.added.map(e=>u(e,``)),changed:a.changed.map(e=>u(e,c(e.type,e.keys??[]))),removed:a.removed.map(e=>u(e,``)),options:o(l),optionCount:l.length},f=[],p=[],m=!1,ee={list:(e,t)=>new Intl.ListFormat(i,{type:`unit`,style:`short`}).formatToParts(e).map(e=>e.type===`element`?{text:e.value,value:t}:{text:e.value}),say:(e,n={})=>{let r=new Map,i={};for(let[e,t]of Object.entries(n))typeof t==`string`?i[e]=t:(r.set(e,t),i[e]=`${i0}${e}${i0}`);let a=[];t(e,i).split(i0).forEach((e,t)=>{t%2==1?a.push(...r.get(e)??[]):e!==``&&a.push({text:e})});let o=a.map(e=>e.text).join(``);f.includes(o)||(f.push(o),p.push(a))},names:e=>(e??[]).flatMap(e=>r.titles?.[e]===void 0?[]:[r.titles[e]]),heading:()=>{m=!0}};for(let t of e.blockers)a0(t,ee);let te=[...a.added,...a.changed],ne=e=>e===`options`?t(`admin.settings.section.options`):te.find(t=>t.id===e)?.title??r.titles?.[e]??t(`admin.import.other_items`),re=e=>e===`options`?`options`:te.find(t=>t.id===e)?.type??r.types?.[e]??`load`,ie=[],ae=0;for(let[r,a]of Object.entries(e.errors)){let o=Object.entries(a);if(o.length===0)continue;let s=re(r);ie.push({title:ne(r),lines:o.map(([a,o])=>{ae+=1;let c=n(s,a,t),l={lang:i,...c?.scale===void 0?{}:{scale:c.scale},...c?.unit===void 0?{}:{unit:c.unit}},u=D(t,o,e.error_limits[r]?.[a],l);return c===void 0?u:`${c.label}: ${u}`})})}return{groups:d,blockerLines:f,blockerRich:p,blockerHeading:m,problemItems:ie,problemCount:ae,canReplace:e.blockers.length===0&&ie.length===0}}var s0=`\0`,c0=e=>`⁨${e}⁩`;b(`ls-admin-import`,class extends v{static{this.properties={hass:{attribute:!1},entryId:{type:String},siteName:{type:String},dirty:{type:Boolean},narrow:{type:Boolean,reflect:!0},t:{attribute:!1},lang:{type:String},_phase:{state:!0},_file:{state:!0},_preview:{state:!0},_failure:{state:!0},_confirming:{state:!0},_lost:{state:!0},_rechecking:{state:!0},_replacing:{state:!0},_replaceError:{state:!0},_announce:{state:!0}}}static{this.styles=[S,o`
      :host {
        display: block;
        min-inline-size: 0;
        max-inline-size: 1100px;
      }
      .back {
        display: flex;
        align-items: center;
        gap: var(--ls-space-3);
        padding-block: var(--ls-space-1) var(--ls-space-3);
        padding-inline: var(--ls-space-1);
      }
      .back h2 {
        margin: 0;
        font-size: 18px;
        font-weight: 500;
      }
      .back button {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 0;
        border: 0;
        border-radius: 50%;
        background: transparent;
        color: inherit;
      }
      :host(:dir(rtl)) .back .ls-icon {
        transform: scaleX(-1);
      }
      .stack {
        display: grid;
        gap: var(--ls-gap);
      }
      .intro {
        margin-block: 0;
      }
      .dropzone {
        display: grid;
        justify-items: center;
        gap: var(--ls-space-2);
        margin-block-start: var(--ls-space-3);
        padding: var(--ls-space-5);
        border: 2px dashed var(--ls-divider);
        border-radius: var(--ls-radius);
        text-align: center;
      }
      .hint,
      .why,
      .file {
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small);
      }
      .hint,
      .why {
        margin: 0;
      }
      .export-line {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--ls-space-2);
        margin-block-start: var(--ls-space-3);
        color: var(--ls-text-secondary);
      }
      .export-line .ls-grow {
        flex: 1 1 24ch;
      }
      .file {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--ls-space-1) var(--ls-space-2);
        margin-block-end: var(--ls-space-2);
      }
      .file .name {
        overflow-wrap: anywhere;
      }
      .group {
        margin-block-start: var(--ls-space-3);
      }
      .group h3 {
        display: flex;
        align-items: center;
        gap: var(--ls-space-2);
        margin-block: 0 var(--ls-space-1);
        font-size: 0.9rem;
        font-weight: 500;
      }
      .group.removed {
        padding-inline-start: 10px;
        border-inline-start: 4px solid var(--ls-error);
      }
      .group ul {
        list-style: none;
        margin: 0;
        padding: 0;
      }
      .group li {
        padding-block: 7px;
        border-block-start: 1px solid var(--ls-divider);
      }
      .group li:first-child {
        border-block-start: 0;
      }
      .kind,
      .keys {
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small);
      }
      .keys {
        display: block;
      }
      .options {
        margin: 0;
      }
      .warning {
        display: flex;
        gap: var(--ls-space-2);
        align-items: flex-start;
        margin-block: var(--ls-space-1) 0;
        color: var(--ls-error);
        font-size: var(--ls-font-small);
      }
      .actions {
        display: flex;
        flex-wrap: wrap;
        justify-content: flex-end;
        gap: var(--ls-space-2);
        margin-block-start: var(--ls-space-3);
        padding-block-start: var(--ls-space-3);
        border-block-start: 1px solid var(--ls-divider);
      }
      :host([narrow]) .actions {
        flex-direction: column-reverse;
        align-items: stretch;
      }
      .note {
        margin-block-start: var(--ls-space-2);
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small);
      }
      ls-alert {
        display: block;
        margin-block-start: var(--ls-space-2);
      }
      .small {
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small);
      }
      .confirm {
        padding: var(--ls-space-4);
        border: 1px solid var(--ls-error);
        border-radius: var(--ls-radius);
        background: var(--ls-surface);
      }
      .confirm b.title {
        display: block;
      }
      .confirm p {
        margin-block: var(--ls-space-1) 0;
      }
      .confirm-actions {
        display: flex;
        flex-wrap: wrap;
        justify-content: flex-end;
        gap: var(--ls-space-2);
        margin-block-start: var(--ls-space-3);
      }
      .sr-only {
        position: absolute;
        inline-size: 1px;
        block-size: 1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
      }
      .line {
        margin-block-start: var(--ls-space-2);
      }
      .why {
        margin-block-start: var(--ls-space-2);
      }
      input[type="file"] {
        display: none;
      }
    `]}constructor(){super(),this._ticket=0,this.entryId=``,this.siteName=``,this.dirty=!1,this.narrow=!1,this.t=e=>e,this.lang=`en`,this._phase=`choose`,this._failure=``,this._confirming=!1,this._lost=!1,this._rechecking=!1,this._replacing=!1,this._replaceError=``,this._announce=``}willUpdate(e){e.has(`entryId`)&&e.get(`entryId`)!==void 0&&this._reset()}_reset(){this._ticket+=1,this._phase=`choose`,this._file=void 0,this._preview=void 0,this._model=void 0,this._failure=``,this._confirming=!1,this._lost=!1,this._rechecking=!1,this._replacing=!1,this._replaceError=``,this._moved(`card`,``);let e=this.renderRoot.querySelector(`input[type=file]`);e!==null&&(e.value=``)}_pick(){this.dirty||this.renderRoot.querySelector(`input[type=file]`)?.click()}async _onFile(e){let t=e.target,n=t.files?.[0];if(t.value=``,n===void 0||this.dirty)return;let r=++this._ticket,i;this._preview=void 0,this._model=void 0,this._failure=``,this._file=void 0;try{i=JSON.parse(await n.text())}catch{i=void 0}if(r!==this._ticket)return;if(typeof i!=`object`||!i||Array.isArray(i)){this._file={name:n.name,document:{}},this._phase=`not_a_file`,this._moved(`card`,this.t(`admin.import.error.not_a_file`));return}let a={name:n.name,document:i};this._file=a,await this._dryRun(r)}async _dryRun(e,t=!1){let n=this._file;if(n===void 0)return;t||(this._phase=`checking`);let r=this.hass;if(r===void 0)this._fail(this._failureText({}));else try{let t=await la(r,this.entryId,n.document,!0);if(e!==this._ticket)return;this._show(t)}catch(t){if(e!==this._ticket)return;this._fail(this._failureText(t))}}_fail(e){this._failure=e,this._rechecking=!1,this._phase=`failed`,this._moved(`card`,e)}_show(e){let t=r0(this._file?.document),n=o0(e,this.t,n0,{lang:this.lang,...t});this._model=n,this._preview=e,this._confirming=!1,this._lost=!1,this._rechecking=!1,this._phase=`preview`;let{t:r}=this;this._moved(`card`,n.canReplace?`${r(`admin.import.preview.title`)}. ${this._summary(e)}`:n.blockerLines.length>0?n.blockerLines.join(` `):r(`admin.import.error.problems`,{count:n.problemCount}))}_moved(e,t){this._focusTo=e,this._announce=t}updated(){let e=this._focusTo;e!==void 0&&(this._focusTo=void 0,(async()=>{if(e!==`card`){let t=this.renderRoot.querySelector(e===`cancel`?`ls-button[data-cancel]`:`ls-button[data-replace]`);await t?.updateComplete,t?.focus();return}let t=this.renderRoot.querySelector(`ls-card`);await t?.updateComplete,t?.focusHeading?.()})())}_failureText(e){let t=typeof e==`object`&&e&&typeof e.message==`string`?e.message:eo(e)??``;return this.t(`admin.import.error.failed`,{message:t}).replace(/\s*[:：]\s*$/,``)}_summary(e){let{t}=this,{diff:n}=e;return t(`admin.import.confirm.body`,{added:t(`admin.import.confirm.added`,{count:n.added.length}),changed:t(`admin.import.confirm.changed`,{count:n.changed.length}),removed:t(`admin.import.confirm.removed`,{count:n.removed.length})})}_ask(){this._preview===void 0||this.dirty||(this._replaceError=``,this._confirming=!0,this._moved(`cancel`,this.t(`admin.import.confirm.title`,{site:c0(this.siteName)})))}_cancelConfirm(){this._replacing||(this._confirming=!1,this._replaceError=``,this._moved(`replace`,``))}async _run(){let e=this._file,t=this._preview,n=this.hass;if(this._replacing||this.dirty||e===void 0||t===void 0)return;if(n===void 0){this._replaceError=this.t(`admin.import.error.replace_failed`,{message:``}).replace(/\s*[:：]\s*$/,``);return}let r=this._ticket;this._replacing=!0,this._replaceError=``;try{let i=await la(n,this.entryId,e.document,!1,t.revision);if(r!==this._ticket)return;if(this._replacing=!1,i.saved){y(this,`ls-imported`,void 0);return}this._show({...t,blockers:i.blockers,errors:i.errors,error_limits:i.error_limits??{}})}catch(e){if(r!==this._ticket)return;if(this._replacing=!1,eo(e)===`conflict`){this._confirming=!1,this._phase=`conflict`,this._moved(`card`,this._conflictText());return}if(eo(e)===void 0){this._confirming=!1,this._lost=!0,this._phase=`conflict`,this._moved(`card`,this.t(`admin.import.error.lost`));return}let t=typeof e==`object`&&e&&typeof e.message==`string`?e.message:eo(e)??``;this._replaceError=this.t(`admin.import.error.replace_failed`,{message:t}),this._announce=this._replaceError}}_conflictText(){return this.t(`admin.import.conflict`,{site:c0(this.siteName)})}_again(){this._rechecking||(this._rechecking=!0,this._dryRun(++this._ticket,!0))}_rich(e,t,n){let r={};for(let e of Object.keys(t))r[e]=`${s0}${e}${s0}`;return n!==void 0&&(r.count=n),this.t(e,r).split(s0).map((e,n)=>n%2==1?t[e]??_:e)}_value(e,t=`plain`){return t===`site`?g`<bdi><b>${e}</b></bdi>`:t===`id`?g`<bdi class="small">${e}</bdi>`:g`<bdi>${e}</bdi>`}_parts(e){return e.map(e=>e.value===void 0?g`${e.text}`:this._value(e.text,e.value))}_header(){let{t:e}=this;return this.narrow?_:g`<div class="back">
          <button
            type="button"
            class="ls-icon-button"
            aria-label=${e(`admin.nav.back`)}
            @click=${()=>y(this,`ls-back`,void 0)}
          >
            ${x(`mdi:arrow-left`)}
          </button>
          <h2>${e(`admin.import.title`)}</h2>
        </div>`}_choose(){let{t:e}=this;return g`<ls-card .heading=${e(`admin.import.choose.title`)} .level=${3}>
      <p class="intro">
        ${this._rich(`admin.import.choose.intro`,{site:g`${this._value(this.siteName,`site`)}`})}
      </p>
      <div class="dropzone">
        <input type="file" accept=".json,application/json" @change=${e=>void this._onFile(e)} />
        <ls-button
          variant="filled"
          .label=${e(`admin.import.choose.button`)}
          ?disabled=${this.dirty}
          ?busy=${this._phase===`checking`}
          @click=${()=>this._pick()}
        ></ls-button>
        <p class="hint">${e(`admin.import.choose.hint`)}</p>
        ${this.dirty?g`<p class="why">${e(`admin.menu.import_dirty`)}</p>`:_}
      </div>
      <div class="export-line">
        ${x(`mdi:information-outline`)}
        <span class="ls-grow">${e(`admin.import.choose.export_line`)}</span>
        <ls-button
          variant="text"
          .label=${e(`admin.menu.export`)}
          @click=${()=>y(this,`ls-menu`,{action:`export`})}
        ></ls-button>
      </div>
    </ls-card>`}_group(e,t,n){if(n.length===0)return _;let{t:r}=this;return g`<section class="group ${e}">
      <h3>
        ${r(`admin.import.group.${e}`)}
        <ls-status-pill .tone=${t} .label=${String(n.length)}></ls-status-pill>
      </h3>
      <ul>
        ${n.map(e=>g`<li>
              ${this._value(e.title)} ${e.kind===``?_:g`<span class="kind">· ${e.kind}</span>`}
              ${e.detail===``?_:g`<span class="keys">${e.detail}</span>`}
            </li>`)}
      </ul>
      ${e===`removed`?g`<p class="warning">
              ${x(`mdi:alert-outline`)}<span>${r(`admin.import.remove_warning`)}</span>
            </p>`:_}
    </section>`}_fileLine(){return g`<div class="file">
      ${this._file===void 0?_:g`<span class="name">${this._value(this._file.name)}</span><span aria-hidden="true">·</span>`}
      <ls-button variant="text" .label=${this.t(`admin.import.another`)} @click=${()=>this._reset()}></ls-button>
    </div>`}_blocked(e){let{t}=this,{problemCount:n}=e,r=e.blockerRich.map(e=>this._parts(e)),i=r.map(e=>g`<div class="line">${e}</div>`);return g`
      ${e.blockerLines.length===0?_:e.blockerHeading?g`<ls-alert tone="error" .heading=${t(`admin.import.error.heading`)}>${i}</ls-alert>`:r.map(e=>g`<ls-alert tone="error"><span>${e}</span></ls-alert>`)}
      ${n===0?_:g`<ls-alert tone="error" .heading=${t(`admin.import.error.problems`,{count:n})}>
              ${e.problemItems.map(e=>g`<div class="line">
                    ${this._value(e.title)}${e.lines.map(e=>g`<span class="keys">${e}</span>`)}
                  </div>`)}
            </ls-alert>`}
      ${n===0?_:g`<p class="why">${t(`admin.import.error.fix_hint`)}</p>`}
      ${e.blockerHeading||n>0?g`<p class="why">${t(`admin.import.error.nothing_changed`)}</p>`:_}
    `}_previewCard(){let{t:e}=this,t=this._model;if(t===void 0)return _;let{groups:n}=t;return g`<ls-card .heading=${e(`admin.import.preview.title`)} .level=${3}>
        ${this._fileLine()}
        ${t.canReplace?g`
                ${this._group(`added`,`ok`,n.added)} ${this._group(`changed`,`warning`,n.changed)}
                ${this._group(`removed`,`error`,n.removed)}
                ${n.options===``?_:g`<section class="group">
                        <h3>
                          ${e(`admin.import.group.options`)}
                          <ls-status-pill .tone=${`warning`} .label=${String(n.optionCount)}></ls-status-pill>
                        </h3>
                        <p class="options">${n.options}</p>
                      </section>`}
                <div class="actions">
                  <ls-button
                    variant="text"
                    .label=${e(`admin.import.cancel`)}
                    @click=${()=>y(this,`ls-back`,void 0)}
                  ></ls-button>
                  <ls-button
                    data-replace
                    variant="danger-outlined"
                    .label=${e(`admin.import.replace`)}
                    @click=${()=>this._ask()}
                  ></ls-button>
                </div>
              `:this._blocked(t)}
      </ls-card>
      ${t.canReplace?g`<div class="note">${e(`admin.import.note`)}</div>`:_}`}_confirm(){let{t:e}=this,t=this._preview;if(t===void 0)return _;let n=t.diff.removed.map(e=>e.title),r=new Intl.ListFormat(this.lang,{type:`conjunction`,style:`long`}).formatToParts(n).map(e=>e.type===`element`?this._value(e.value):g`${e.value}`);return g`<div class="confirm" role="group" aria-labelledby="confirm-title">
      <b class="title" id="confirm-title"
        >${this._rich(`admin.import.confirm.title`,{site:this._value(this.siteName)})}</b
      >
      <p>
        ${this._summary(t)}
        ${n.length===0?_:this._rich(`admin.import.confirm.removed_names`,{names:r},n.length)}
        ${e(`admin.import.confirm.undone`)}
      </p>
      ${this._replaceError===``?_:g`<ls-alert tone="error" .text=${this._replaceError}></ls-alert>`}
      <div class="confirm-actions">
        <ls-button
          data-cancel
          variant="outlined"
          .label=${e(`admin.import.cancel`)}
          ?disabled=${this._replacing}
          @click=${()=>this._cancelConfirm()}
        ></ls-button>
        <ls-button
          variant="danger"
          .label=${e(`admin.import.confirm.replace`)}
          ?busy=${this._replacing}
          @click=${()=>void this._run()}
        ></ls-button>
      </div>
    </div>`}render(){let{t:e}=this,t;switch(this._phase){case`preview`:t=this._confirming?this._confirm():this._previewCard();break;case`conflict`:t=g`<ls-card .heading=${e(`admin.import.preview.title`)} .level=${3}>
          ${this._fileLine()}
          <ls-alert
            tone="warning"
            .text=${this._lost?e(`admin.import.error.lost`):this._conflictText()}
            .actionLabel=${e(`admin.import.preview_again`)}
            .actionBusy=${this._rechecking}
            @ls-alert-action=${()=>this._again()}
          ></ls-alert>
        </ls-card>`;break;case`not_a_file`:t=g`<ls-card .heading=${e(`admin.import.preview.title`)} .level=${3}>
          ${this._fileLine()}
          <ls-alert tone="error" .text=${e(`admin.import.error.not_a_file`)}></ls-alert>
        </ls-card>`;break;case`failed`:t=g`<ls-card .heading=${e(`admin.import.preview.title`)} .level=${3}>
          ${this._fileLine()}
          <ls-alert tone="error" .text=${this._failure}></ls-alert>
        </ls-card>`;break;default:t=this._choose()}return g`${this._header()}
      <div class="stack">${t}</div>
      <div class="sr-only" role="status" aria-live="polite">${this._announce}</div>`}}),b(`ls-admin-confirm`,class extends v{static{this.properties={open:{type:Boolean},title:{type:String},body:{type:String},confirmLabel:{type:String},cancelLabel:{type:String}}}static{this.styles=[...C,o`
      .ls-confirm {
        padding-block: 12px;
        padding-inline: 16px;
        border: 2px solid var(--ls-warning);
        border-radius: var(--ls-radius);
        background: var(--ls-surface);
      }
      .ls-confirm:focus {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
    `]}constructor(){super(),this.open=!1,this.title=``,this.body=``,this.confirmLabel=``,this.cancelLabel=``}updated(e){this.open&&e.has(`open`)&&this.renderRoot.querySelector(`[role=alertdialog]`)?.focus()}keydown(e){e.key===`Escape`&&(e.stopPropagation(),y(this,`ls-cancel`,void 0))}render(){return this.open?g`<div
      class="ls-confirm"
      role="alertdialog"
      tabindex="-1"
      aria-labelledby="ls-confirm-title"
      aria-describedby="ls-confirm-body"
      @keydown=${this.keydown}
    >
      <div class="ls-row">
        ${x(`mdi:alert-circle-outline`)}<strong id="ls-confirm-title" class="ls-grow">${this.title}</strong>
      </div>
      <div id="ls-confirm-body" class="ls-text">${this.body}</div>
      <div class="ls-row">
        <button type="button" class="ls-primary" @click=${()=>y(this,`ls-confirm`,void 0)}>
          ${this.confirmLabel}
        </button>
        <button type="button" @click=${()=>y(this,`ls-cancel`,void 0)}>${this.cancelLabel}</button>
      </div>
    </div>`:_}}),b(`ls-admin-details-card`,class extends v{static{this.properties={overview:{attribute:!1},t:{attribute:!1},lang:{type:String},_open:{state:!0}}}static{this.styles=[S,o`
      :host {
        display: block;
        min-inline-size: 0;
      }
      button.toggle {
        display: flex;
        align-items: center;
        gap: var(--ls-space-2);
        box-sizing: border-box;
        inline-size: 100%;
        min-block-size: 48px;
        padding: 0;
        border: 0;
        background: transparent;
        color: inherit;
        font: inherit;
        text-align: start;
        cursor: pointer;
        border-radius: var(--ls-radius);
      }
      button.toggle:focus-visible {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
      .title {
        flex: 1 1 auto;
        font-size: var(--ls-font-heading);
        font-weight: 600;
      }
      .sec {
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small);
      }
      .row {
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        gap: var(--ls-space-1) var(--ls-space-3);
        padding-block: var(--ls-space-2);
        border-block-start: 1px solid var(--ls-divider);
      }
      .row .label {
        flex: 1 1 12ch;
      }
      .row .value {
        flex: 2 1 16ch;
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small);
        overflow-wrap: anywhere;
        text-align: end;
      }
    `]}constructor(){super(),this.t=e=>e,this.lang=`en`,this._open=!1}rows(e){let{t,lang:n}=this,r=[],i=ou(e);r.push({label:t(`supply.title`),value:e.supply.evidence===``?i===``?t(`admin.power.unknown`):i:t(`admin.details.supply_value`,{source:i===``?t(`admin.power.unknown`):i,evidence:e.supply.evidence})}),r.push({label:t(`admin.details.also_possible`),value:e.supply.candidates.length===0?t(`admin.details.none`):su(e,t)});let a=this.room(e);a!==void 0&&r.push(a);for(let[i,a]of[[`over_target`,`admin.source.over_target`],[`over_cap`,`admin.source.over_cap`]]){let o=e.sources.filter(e=>e.headroom?.[i]===!0).map(e=>e.name);if(o.length===0)continue;let s=i===`over_cap`?e.active_headroom?.cap_w:null,c=o.join(`, `);r.push({label:t(a),value:s==null?c:`${c} · ${t(`admin.details.limit`,{value:ru(s,n,t)})}`})}let o=fu(e.battery,n,t);o!==``&&r.push({label:t(`admin.details.battery`),value:o});let s=Math.max(0,...e.sources.map(e=>e.update_interval_s??0));return s>0&&r.push({label:t(`admin.details.readings`),value:s<90?t(`admin.details.every_s`,{n:L(Math.max(1,Math.round(s)),n)}):t(`admin.details.every_min`,{n:L(Math.round(s/60),n)})}),r}room(e){let t=e.active_headroom,n=iu(e);if(t==null||n===void 0)return;let{t:r,lang:i}=this,a=[];if(t.room_a!==null&&a.push(r(`admin.source.amps`,{value:L(Math.abs(t.room_a),i,1)})),t.room_w!==null&&a.push(r(`admin.source.watts`,{value:L(Math.abs(t.room_w),i)})),a.length===0)return;let o=(t.room_a??0)<0||(t.room_w??0)<0,s=t.binding===`w`||t.target_a===null?t.target_w===null?``:r(`admin.source.watts`,{value:L(t.target_w,i)}):r(`admin.source.amps`,{value:L(t.target_a,i,1)}),c=a.join(` · `);return{label:r(`admin.details.room`,{name:n.name}),value:o?r(s===``?`admin.details.room_over`:`admin.details.room_over_target`,{room:c,target:s}):s===``?r(`admin.details.room_left`,{room:c}):r(`admin.details.room_target`,{room:c,target:s})}}render(){let e=this.overview;if(e===void 0)return _;let t=this.t;return g`<ls-card>
      <button
        type="button"
        class="toggle"
        aria-expanded=${this._open?`true`:`false`}
        aria-controls="details"
        @click=${()=>{this._open=!this._open}}
      >
        <span class="title">${t(`admin.details.title`)}</span>
        <span class="sec">${t(`admin.details.subtitle`)}</span>
        ${x(this._open?`mdi:chevron-up`:`mdi:chevron-down`)}
      </button>
      <div id="details">
        ${this._open?this.rows(e).map(e=>g`<div class="row">
                    <span class="label">${e.label}</span><span class="value">${e.value}</span>
                  </div>`):_}
      </div>
    </ls-card>`}}),b(`ls-meter`,class extends v{static{this.properties={value:{attribute:!1},label:{type:String},name:{type:String},warnAt:{type:Number},errorAt:{type:Number},markAt:{attribute:!1}}}static{this.styles=o`
    ${S}
    :host {
      display: block;
    }
    .track {
      position: relative;
    }
    .mark {
      position: absolute;
      inset-block: -4px;
      inline-size: 2px;
      background: var(--ls-text);
      border-radius: 1px;
    }
    .bar {
      block-size: 10px;
      border-radius: 5px;
      background: var(--ls-divider);
      overflow: hidden;
    }
    .fill {
      block-size: 100%;
      background: var(--ls-accent);
    }
    .ok .fill {
      background: var(--ls-success);
    }
    .warning .fill {
      background: var(--ls-warning);
    }
    .error .fill {
      background: var(--ls-error);
    }
    .label {
      margin-block-start: var(--ls-space-1);
      color: var(--ls-text-secondary);
      font-size: var(--ls-font-small);
      overflow-wrap: anywhere;
    }
  `}constructor(){super(),this.value=null,this.label=``,this.name=``,this.warnAt=90,this.errorAt=100,this.markAt=null}render(){if(this.value===null)return g`<div class="label">${this.label}</div>`;let e=Math.min(100,Math.max(0,this.value)),t=this.value>=this.errorAt?`error`:this.value>=this.warnAt?`warning`:`ok`,n=this.markAt===null?null:Math.min(100,Math.max(0,this.markAt)),r=n===null?_:g`<div
            class="mark"
            aria-hidden="true"
            style="inset-inline-start: ${n>=100?`calc(100% - 2px)`:`${n}%`}"
          ></div>`;return g`<div class="track"><div
        class="bar ${t}"
        role="meter"
        aria-valuemin="0"
        aria-valuemax="100"
        aria-label=${this.name===``?_:this.name}
        aria-valuenow=${e}
        aria-valuetext=${this.label}
      >
        <div class="fill" style="inline-size: ${e}%"></div>
      </div>${r}</div>
      ${this.label===``?_:g`<div class="label">${this.label}</div>`}`}}),b(`ls-admin-power-card`,class extends v{static{this.properties={overview:{attribute:!1},recommended:{attribute:!1},t:{attribute:!1},lang:{type:String}}}static{this.styles=[S,o`
      :host {
        display: block;
        min-inline-size: 0;
      }
      ls-card {
        block-size: 100%;
      }
      .big {
        font-size: 22px;
        font-weight: 500;
        overflow-wrap: anywhere;
      }
      .sec {
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small);
        overflow-wrap: anywhere;
      }
      ls-alert {
        display: block;
        margin-block-start: var(--ls-space-3);
      }
      ls-meter {
        margin-block-start: var(--ls-space-2);
      }
      .legend {
        margin-block-start: var(--ls-space-1);
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small);
        overflow-wrap: anywhere;
      }
    `]}constructor(){super(),this.t=e=>e,this.lang=`en`}fix(e){y(this,`ls-fix`,{id:e,section:`sources`,field:`battery.inverter_limit_w`})}note(){let e=this.recommended;return e===void 0?_:g`<ls-alert
      tone="info"
      .text=${this.t(`admin.power.recommended`)}
      .actionLabel=${this.t(`admin.setup.set_it`)}
      @ls-alert-action=${()=>this.fix(e.id)}
    ></ls-alert>`}batteryLimitLine(e,t){let{t:n,lang:r}=this,i=e.sources.find(e=>e.kind===`battery`)?.id??this.recommended?.id,a=e.battery_limit?.entity_name??e.battery_limit?.entity_id??``,o=i===void 0?``:n(`admin.power.open`),s=()=>i===void 0?void 0:this.fix(i);if(t===`number`){let t=e.active_headroom?.cap_w;return t==null?_:g`<ls-alert
        tone="warning"
        .text=${n(`admin.power.limit_fallback`,{sensor:a,size:ru(t,r,n)})}
        .actionLabel=${o}
        @ls-alert-action=${s}
      ></ls-alert>`}return t===`none`?g`<ls-alert
        tone="info"
        .text=${n(`admin.power.limit_none`)}
        .actionLabel=${i===void 0?``:n(`admin.setup.set_it`)}
        @ls-alert-action=${s}
      ></ls-alert>`:g`<ls-alert
      tone="warning"
      .text=${n(`admin.power.limit_unknown`,{sensor:a})}
      .actionLabel=${o}
      @ls-alert-action=${s}
    ></ls-alert>`}render(){let e=this.overview;if(e===void 0)return _;let{t,lang:n}=this,r=ou(e),i=t(`admin.power.title`);if(au(e)||r===``)return g`<ls-card .heading=${i}>
        <div class="big">${t(`admin.power.unknown`)}</div>
        ${e.supply.evidence===``?_:g`<div class="sec">${t(`admin.supply.evidence`,{text:e.supply.evidence})}</div>`}
        ${e.supply.candidates.length===0?_:g`<div class="sec">${t(`admin.supply.candidates`,{names:su(e,t)})}</div>`}
        ${this.note()}
      </ls-card>`;let a=e.supply.state===`battery`,o=a?e.battery_limit?.state??null:null,s=o===`none`||o===`unknown`,c=[cu(e,n,t),a?fu(e.battery,n,t):``].filter(e=>e!==``).join(` · `),l=s?void 0:uu(e,n,t);return g`<ls-card .heading=${i}>
      <div class="big">${r}</div>
      ${c===``?_:g`<div class="sec">${c}</div>`}
      ${l===void 0?_:g`<ls-meter
                .value=${l.pct}
                .markAt=${l.markPct}
                .warnAt=${l.markPct}
                .errorAt=${100.0001}
                .label=${l.label}
                .name=${t(`shedding.meter_name`)}
              ></ls-meter>
              <div class="legend">${l.markLine}</div>`}
      ${o===null||o===`sensor`||o===`entered`?_:this.batteryLimitLine(e,o)}
      ${o===`none`?_:this.note()}
    </ls-card>`}});var l0={sources:`sources`,tiers:`tiers`,loads:`loads`};b(`ls-admin-setup-card`,class extends v{static{this.properties={setup:{attribute:!1},t:{attribute:!1}}}static{this.styles=[S,o`
      :host {
        display: block;
        min-inline-size: 0;
      }
      :host([hidden]) {
        display: none;
      }
      .row {
        display: flex;
        align-items: center;
        gap: var(--ls-space-3);
        min-inline-size: 0;
        padding-block: var(--ls-space-2);
        border-block-start: 1px solid var(--ls-divider);
      }
      .row:first-of-type {
        border-block-start: 0;
      }
      .grow {
        flex: 1 1 auto;
        min-inline-size: 0;
        overflow-wrap: anywhere;
      }
      .sec {
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small);
      }
      .ico {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex: none;
        inline-size: 28px;
        block-size: 28px;
        border-radius: 50%;
        font-size: var(--ls-font-small);
        --mdc-icon-size: 18px;
      }
      .done .ico {
        background: color-mix(in srgb, var(--ls-success) 16%, transparent);
        color: var(--ls-success);
      }
      .problem .ico {
        background: color-mix(in srgb, var(--ls-error) 16%, transparent);
        color: var(--ls-error);
      }
      .open .ico,
      .muted .ico {
        background: color-mix(in srgb, var(--ls-text-secondary) 18%, transparent);
        color: var(--ls-text-secondary);
      }
      .recommended .ico {
        background: color-mix(in srgb, var(--ls-warning, var(--warning-color, #ff9800)) 18%, transparent);
        color: var(--ls-warning, var(--warning-color, #ff9800));
      }
      .tag {
        font-weight: 500;
      }
      ls-button {
        flex: none;
      }
      .muted .grow {
        color: var(--ls-text-secondary);
      }
    `]}constructor(){super(),this.t=e=>e}label(e){return this.t(`admin.setup.step_${e}`)}doneRow(e){return g`<div class="row done" data-step=${e.key}>
      <span class="ico">${x(`mdi:check`)}</span>
      <span class="grow">${this.label(e.key)}</span>
      ${e.summary===void 0?_:g`<span class="sec">${e.summary}</span>`}
    </div>`}problemRow(e){return g`<div class="row problem" data-step="problems" data-problem=${e.id}>
      <span class="ico">${x(`mdi:alert-circle-outline`)}</span>
      <span class="grow"
        ><b>${this.t(`admin.setup.fix_item`,{name:e.name})}</b><br /><span class="sec"
          >${e.message}</span
        ></span
      >
      <ls-button
        variant="filled"
        .label=${this.t(`admin.setup.fix`)}
        .accessibleLabel=${this.t(`admin.setup.fix_item`,{name:e.name})}
        @click=${()=>y(this,`ls-fix`,{id:e.id})}
      ></ls-button>
    </div>`}openRow(e,t,n){let r=e.key,i=r===`monitor`;return g`<div class="row open" data-step=${r}>
      <span class="ico">${t}</span>
      <span class="grow">${this.label(r)} <span class="sec">— ${this.t(`admin.setup.about_${r}`)}</span></span>
      <ls-button
        variant=${n?`filled`:`text`}
        .label=${this.t(i?`admin.setup.turn_off`:`admin.setup.start`)}
        .accessibleLabel=${i?this.t(`admin.setup.turn_off_monitor`):this.t(`admin.setup.start_step`,{step:this.label(r)})}
        @click=${e=>{let t=l0[r];i?y(this,`ls-monitor-only`,{enabled:!1,trigger:e.currentTarget}):t!==void 0&&y(this,`ls-navigate`,{section:t})}}
      ></ls-button>
    </div>`}laterRow(e,t){return g`<div class="row muted" data-step=${e.key}>
      <span class="ico">${t}</span><span class="grow">${this.label(e.key)}</span>
    </div>`}recommendedRow(e){let t=this.t;return g`<div class="row recommended" data-step="recommended">
      <span class="ico">${x(`mdi:star`)}</span>
      <span class="grow"
        ><b class="tag">${t(`admin.setup.recommended`)}</b><br /><span class="sec">${t(`admin.setup.recommended_about`)}</span></span
      >
      <ls-button
        variant="text"
        .label=${t(`admin.setup.set_it`)}
        .accessibleLabel=${t(`admin.setup.set_it_about`)}
        @click=${()=>y(this,`ls-fix`,{id:e,section:`sources`,field:`battery.inverter_limit_w`})}
      ></ls-button>
    </div>`}render(){let e=this.setup;if(e===void 0||e.complete)return _;let t=this.t,n=e.steps.some(e=>!e.done&&(e.problems?.length??0)>0),r=e.steps.find(e=>!e.done&&e.key!==`problems`),i=e.steps.flatMap((e,t)=>e.done?[this.doneRow(e)]:e.key===`problems`?(e.problems??[]).map(e=>this.problemRow(e)):e===r?[this.openRow(e,t+1,!n)]:[this.laterRow(e,t+1)]);return e.recommended!==void 0&&i.push(this.recommendedRow(e.recommended.id)),g`<ls-card
      .heading=${t(`admin.setup.title`)}
      .headingNote=${t(`admin.setup.count`,{done:e.done,total:e.total})}
      >${i}</ls-card
    >`}});function u0(e){return e.loads.filter(e=>e.state===`shed`).length}function d0(e,t,n){if(e.paused_open_ended)return{tone:`neutral`,label:t(`shedding.paused_open`)};let r=e.paused_until===null?``:fl(e.paused_until,n);if(r!==``)return{tone:`neutral`,label:t(`shedding.paused_until`,{time:r})};let i=u0(e);return i>0?{tone:`warning`,label:t(`admin.shedding.switched_off`,{n:i})}:{tone:`ok`,label:t(`admin.shedding.none`)}}b(`ls-admin-shedding-card`,class extends v{static{this.properties={overview:{attribute:!1},t:{attribute:!1},lang:{type:String}}}static{this.styles=[S,o`
      :host {
        display: block;
        min-inline-size: 0;
      }
      .row {
        display: flex;
        align-items: center;
        gap: var(--ls-space-3);
        margin-block-start: var(--ls-space-2);
      }
      .grow {
        flex: 1 1 auto;
        min-inline-size: 0;
        overflow-wrap: anywhere;
      }
      ls-card {
        block-size: 100%;
      }
      ls-button.danger {
        --ls-accent: var(--ls-error);
        margin-inline-start: calc(-1 * var(--ls-space-4));
      }
    `]}constructor(){super(),this.t=e=>e,this.lang=`en`}render(){let e=this.overview;if(e===void 0)return _;let{t,lang:n}=this,r=d0(e,t,n),i=t(`admin.shedding.monitor_only`);return g`<ls-card .heading=${t(`admin.shedding.title`)}>
      <ls-status-pill .tone=${r.tone} .label=${r.label}></ls-status-pill>
      <div class="row">
        <span class="grow">${i}</span>
        <ls-switch
          .checked=${e.monitor_only}
          .accessibleLabel=${i}
          @ls-switch-change=${e=>{e.stopPropagation(),y(this,`ls-monitor-only`,{enabled:e.detail.checked,trigger:e.currentTarget})}}
        ></ls-switch>
      </div>
      ${e.release_active?g`<ls-button
              class="danger"
              variant="text"
              .label=${t(`admin.action.cancel_release`)}
              @click=${e=>y(this,`ls-cancel-release`,{trigger:e.currentTarget})}
            ></ls-button>`:u0(e)>0?g`<ls-button
                class="danger"
                variant="text"
                .label=${t(`admin.action.release_all`)}
                @click=${e=>y(this,`ls-release-all`,{trigger:e.currentTarget})}
              ></ls-button>`:_}
    </ls-card>`}});var f0=new Set([`running`,`starting`,`start_requested`]);b(`ls-admin-sources-card`,class extends v{static{this.properties={overview:{attribute:!1},errors:{attribute:!1},t:{attribute:!1},lang:{type:String}}}static{this.styles=[S,o`
      :host {
        display: block;
        min-inline-size: 0;
      }
      .row {
        display: flex;
        align-items: center;
        gap: var(--ls-space-2);
        min-inline-size: 0;
        border-block-start: 1px solid var(--ls-divider);
      }
      .row:first-of-type {
        border-block-start: 0;
      }
      button.open {
        display: flex;
        flex: 1 1 auto;
        align-items: center;
        gap: var(--ls-space-3);
        min-inline-size: 0;
        min-block-size: 48px;
        padding-block: var(--ls-space-2);
        padding-inline: 0;
        border: 0;
        background: transparent;
        color: inherit;
        font: inherit;
        text-align: start;
        cursor: pointer;
        border-radius: var(--ls-radius);
      }
      button.open:focus-visible {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
      .ico {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex: none;
        inline-size: 28px;
        block-size: 28px;
        border-radius: 50%;
        background: color-mix(in srgb, var(--ls-accent) 16%, transparent);
        color: var(--ls-accent);
        --mdc-icon-size: 18px;
      }
      .ico.off {
        background: var(--ls-divider);
        color: var(--ls-text-secondary);
      }
      .text {
        flex: 1 1 auto;
        min-inline-size: 0;
        overflow-wrap: anywhere;
      }
      .sec {
        display: block;
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small);
      }
      .chev {
        flex: none;
        color: var(--ls-text-secondary);
        --mdc-icon-size: 20px;
      }
      .chev:dir(rtl) {
        transform: scaleX(-1);
      }
      .empty {
        color: var(--ls-text-secondary);
      }
    `]}constructor(){super(),this.errors={},this.t=e=>e,this.lang=`en`}generatorOf(e){return this.overview?.generators.find(t=>t.id===e.id)}act(e,t,n,r){y(this,`ls-admin-action`,{action:e,entityId:t,trigger:r.currentTarget,fallback:()=>this.shadowRoot?.querySelector(`[data-source="${n}"] button.open`)})}button(e,t){if(t===void 0||t.entity_id===null)return _;let{t:n}=this,r=t.entity_id,i=e.name;if(t.state===`failed`)return g`<ls-button
        .label=${n(`admin.action.clear_failed_start`)}
        .accessibleLabel=${n(`admin.action.clear_failed_start_named`,{name:i})}
        @click=${t=>this.act(`clear_failed_start`,r,e.id,t)}
      ></ls-button>`;let a=f0.has(t.state);return!a&&t.state!==`idle`?_:g`<ls-button
      .label=${n(a?`admin.generator.stop`:`admin.generator.start`)}
      .accessibleLabel=${n(a?`admin.generator.stop_named`:`admin.generator.start_named`,{name:i})}
      @click=${t=>this.act(a?`generator_stop`:`generator_start`,r,e.id,t)}
    ></ls-button>`}row(e){let t=this.t,n=this.generatorOf(e),r=e.available===!0,i=Object.keys(this.errors[e.id]??{}).length>0,a=t=>y(this,`ls-fix`,{id:e.id,section:`sources`,trigger:t.currentTarget});return g`<div class="row" data-source=${e.id}>
      <button type="button" class="open" @click=${a}>
        <span class="ico ${r?``:`off`}">${x(od(e.kind))}</span>
        <span class="text"
          ><b>${e.name}</b
          ><span class="sec"
            >${this.overview===void 0?``:sd(this.overview,e.id,t,this.lang)?.text??``}</span
          ></span
        >
        ${i?g`<ls-status-pill tone="error" .label=${t(`admin.source.problem`)}></ls-status-pill>`:_}
      </button>
      ${this.button(e,n)}
      <span class="chev" aria-hidden="true" @click=${a}>${x(`mdi:chevron-right`)}</span>
    </div>`}render(){let e=this.overview;if(e===void 0)return _;let t=this.t;return g`<ls-card .heading=${t(`admin.source.title`)}>
      ${e.sources.length===0?g`<div class="empty">${t(`admin.empty.sources`)}</div>`:e.sources.map(e=>this.row(e))}
    </ls-card>`}}),b(`ls-empty-state`,class extends v{static{this.properties={variant:{type:String},icon:{type:String},heading:{type:String},text:{type:String},actionLabel:{type:String},actionVariant:{type:String}}}static{this.styles=o`
    ${S}
    :host {
      display: block;
    }
    .empty {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: var(--ls-space-2);
      padding-block: var(--ls-space-6);
      padding-inline: var(--ls-space-4);
      text-align: center;
    }
    .empty .ls-icon {
      color: var(--disabled-text-color, #9e9e9e);
      --mdc-icon-size: 48px;
      font-size: 48px;
    }
    h3 {
      margin: 0;
      font-size: var(--ls-font-heading);
      font-weight: 500;
    }
    ls-button {
      margin-block-start: 10px;
    }
    p {
      margin: 0;
      color: var(--ls-text-secondary);
      font-size: var(--ls-font-body);
    }
  `}constructor(){super(),this.variant=`nothing-yet`,this.heading=``,this.text=``,this.actionVariant=`outlined`}render(){let e=this.icon!==void 0&&this.icon!==``,t=this.actionLabel!==void 0&&this.actionLabel!==``;return g`<div class="empty ${this.variant}">
      ${e?x(this.icon):_}
      <h3>${this.heading}</h3>
      <p>${this.text}</p>
      ${t?g`<ls-button
              .variant=${this.actionVariant}
              .label=${this.actionLabel}
              @click=${()=>y(this,`ls-empty-action`,{})}
            ></ls-button>`:_}
    </div>`}});var p0={on:`ok`,switched_off:`warning`,overload_only:`neutral`};b(`ls-admin-tiers-card`,class extends v{static{this.properties={overview:{attribute:!1},now:{attribute:!1},t:{attribute:!1},lang:{type:String},_open:{state:!0}}}static{this.styles=[S,o`
      :host {
        display: block;
        min-inline-size: 0;
      }
      .tier {
        display: flex;
        align-items: center;
        gap: var(--ls-space-3);
        padding-block: var(--ls-space-2);
      }
      .tier {
        margin-block-start: var(--ls-space-1);
      }
      .tier:first-of-type {
        margin-block-start: 0;
      }
      [data-tier] + [data-tier] {
        border-block-start: 1px solid var(--ls-divider);
        margin-block-start: var(--ls-space-2);
        padding-block-start: var(--ls-space-1);
      }
      .lvl {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex: none;
        box-sizing: border-box;
        inline-size: 22px;
        block-size: 22px;
        border-radius: 50%;
        background: var(--ls-divider);
        color: var(--ls-text-secondary);
        font-size: 12px;
        font-weight: 600;
      }
      .grow {
        flex: 1 1 auto;
        min-inline-size: 0;
        overflow-wrap: anywhere;
      }
      .load {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--ls-space-2);
        padding-block: var(--ls-space-1);
        padding-inline-start: var(--ls-space-8, 32px);
        min-inline-size: 0;
      }
      .load .grow {
        flex: 1 1 12ch;
      }
      .sr {
        position: absolute;
        inline-size: 1px;
        block-size: 1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
      }
      .sec {
        display: block;
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small);
      }
      button.why {
        display: inline-flex;
        align-items: center;
        gap: var(--ls-space-1);
        box-sizing: border-box;
        min-block-size: 48px;
        min-inline-size: 48px;
        padding-inline: var(--ls-space-2);
        border: 0;
        border-radius: var(--ls-radius);
        background: transparent;
        color: var(--ls-accent);
        font: inherit;
        font-weight: 500;
        cursor: pointer;
      }
      button.why:focus-visible {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
      .why-box {
        margin-block: var(--ls-space-1) var(--ls-space-2);
        margin-inline: var(--ls-space-8, 32px) 0;
        padding: var(--ls-space-2) var(--ls-space-3);
        background: color-mix(in srgb, var(--ls-text-secondary) 10%, transparent);
        border-radius: 8px;
        font-size: var(--ls-font-small);
      }
    `]}constructor(){super(),this.now=new Date,this.t=e=>e,this.lang=`en`,this._open=new Set}toggle(e){let t=new Set(this._open);t.delete(e)||t.add(e),this._open=t}line(e){return this.overview===void 0?``:ld(this.overview,e.id,this.now.getTime(),this.t,this.lang)?.text??``}load(e){let{t}=this,n=this._open.has(e.id),r=`why-${e.id}`;return g`<div data-load=${e.id}>
      <div class="load">
        <span class="grow"><b>${e.name}</b><span class="sec">${this.line(e)}</span></span>
        ${nu(this,e,t,{fallback:()=>this.shadowRoot?.querySelector(`[data-load="${e.id}"] button.why`)})}
        <button
          type="button"
          class="why"
          aria-expanded=${n?`true`:`false`}
          aria-controls=${r}
          aria-label=${t(`admin.load.why_toggle`,{name:e.name})}
          @click=${()=>this.toggle(e.id)}
        >
          ${t(`admin.load.why`)}${x(n?`mdi:chevron-up`:`mdi:chevron-down`)}
        </button>
      </div>
      <div id=${r}>
        ${n?g`<div class="why-box">
                <ls-admin-load-why .checks=${e.why} .t=${t} .lang=${this.lang} .now=${this.now}></ls-admin-load-why>
              </div>`:_}
      </div>
    </div>`}tier(e,t){let{t:n}=this,r=e?.state??`on`;return g`<div data-tier=${e?.id??`none`}>
      <div class="tier">
        ${e===void 0?g`<b class="grow">${n(`admin.load.tier_missing`)}</b>`:g`<span class="lvl" aria-hidden="true">${e.level}</span
                ><b class="grow"
                  ><span class="sr">${n(`admin.tier.level`,{level:e.level})}: </span>${e.name}</b
                >
                <ls-status-pill
                  .tone=${p0[r]??`neutral`}
                  .label=${n(`tiers.state.${r}`)}
                ></ls-status-pill>`}
      </div>
      ${t.map(e=>this.load(e))}
    </div>`}render(){let e=this.overview;if(e===void 0)return _;let t=this.t,n=[...e.tiers].sort((e,t)=>e.level-t.level),r=new Set(n.map(e=>e.id)),i=e.loads.filter(e=>!r.has(e.tier_id));return g`<ls-card .heading=${t(`admin.tiers.title`)}>
      ${n.length===0&&i.length===0?g`<ls-empty-state
              icon="mdi:layers-outline"
              .heading=${t(`admin.empty.tiers`)}
              .text=${t(`admin.section.tiers.intro`)}
              .actionLabel=${t(`admin.tiers.create`)}
              @ls-empty-action=${()=>y(this,`ls-navigate`,{section:`tiers`})}
            ></ls-empty-state>`:_}
      ${n.map(t=>this.tier(t,e.loads.filter(e=>e.tier_id===t.id)))}
      ${i.length===0?_:this.tier(void 0,i)}
    </ls-card>`}});function m0(e,t,n){let r={};for(let t of[e.sources,e.input_groups,e.tiers,e.loads])for(let[e,n]of Object.entries(t))r[e]=String(n.name??``);r.options=n(`admin.settings.section.options`);let i=[];for(let e of[...Object.keys(r).filter(e=>e!==`options`),`options`]){let a=Object.values(t[e]??{})[0],o=r[e];a!==void 0&&o!==void 0&&i.push({id:e,name:o,message:D(n,a)})}return i}function h0(e){for(let[t,n]of Object.entries(e.sources)){if(n.kind!==`battery`)continue;let e=n.battery??{},r=e=>e==null||e===``;if(r(e.inverter_limit_w)&&r(e.inverter_limit_entity))return{id:t}}}function g0(e,t,n,r){let i=Object.keys(e.sources).length,a=m0(e,t,r),o=[{key:`sources`,done:i>0,...i>0?{summary:r(`admin.setup.sources_count`,{n:i})}:{}},{key:`problems`,done:a.length===0,...a.length>0?{problems:a}:{}},{key:`tiers`,done:Object.keys(e.tiers).length>0},{key:`loads`,done:Object.keys(e.loads).length>0},{key:`monitor`,done:!n}],s=o.filter(e=>e.done).length,c=h0(e);return{done:s,total:5,complete:s===5,steps:o,...c===void 0?{}:{recommended:c}}}b(`ls-admin-overview`,class extends v{static{this.properties={overview:{attribute:!1},now:{attribute:!1},t:{attribute:!1},lang:{type:String},stored:{attribute:!1},storedErrors:{attribute:!1}}}static{this.styles=[...C,o`
      .ls-cards {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
        gap: var(--ls-gap);
        margin-block-end: var(--ls-gap);
      }
      .ls-cards > ls-admin-setup-card,
      .ls-cards > ls-admin-sources-card,
      .ls-cards > ls-admin-tiers-card,
      .ls-cards > ls-admin-details-card {
        grid-column: 1 / -1;
      }
    `]}constructor(){super(),this.now=new Date,this.t=e=>e,this.lang=`en`,this.storedErrors={}}render(){let e=this.overview;if(e===void 0)return _;let t=this.t,n=this.stored===void 0?void 0:g0(this.stored,this.storedErrors,e.monitor_only,t),r=this.stored===void 0?{}:this.storedErrors;return g`
      <div class="ls-cards">
        ${n===void 0||n.complete?_:g`<ls-admin-setup-card .setup=${n} .t=${t}></ls-admin-setup-card>`}
        <ls-admin-power-card
          .overview=${e}
          .recommended=${n?.complete===!0?n.recommended:void 0}
          .t=${t} .lang=${this.lang}></ls-admin-power-card>
        <ls-admin-shedding-card .overview=${e} .t=${t} .lang=${this.lang}></ls-admin-shedding-card>
        <ls-admin-sources-card .overview=${e} .errors=${r} .t=${t} .lang=${this.lang}></ls-admin-sources-card>
        <ls-admin-tiers-card .overview=${e} .now=${this.now} .t=${t} .lang=${this.lang}></ls-admin-tiers-card>
        <ls-admin-details-card .overview=${e} .t=${t} .lang=${this.lang}></ls-admin-details-card>
      </div>
    `}}),b(`ls-admin-menu`,class extends v{static{this.properties={anyShed:{type:Boolean},dirty:{type:Boolean},releaseActive:{type:Boolean},t:{attribute:!1},_open:{state:!0}}}static{this.styles=[S,o`
      :host {
        position: relative;
        display: inline-block;
      }
      .trigger {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 0;
        border: 0;
        border-radius: 50%;
        background: transparent;
        color: inherit;
      }
      .menu {
        position: absolute;
        inset-inline-end: 0;
        inset-block-start: 100%;
        z-index: 5;
        inline-size: max-content;
        min-inline-size: 220px;
        max-inline-size: min(320px, 90vw);
        padding-block: 6px;
        background: var(--ls-surface);
        color: var(--ls-text);
        border: 1px solid var(--ls-divider);
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
      }
      .item {
        display: flex;
        align-items: center;
        gap: var(--ls-space-3);
        inline-size: 100%;
        box-sizing: border-box;
        text-align: start;
        border: 0;
        border-radius: 0;
        padding-block: 9px;
        padding-inline: 16px;
        background: transparent;
        color: var(--ls-text);
        font-weight: 400;
      }
      .item:focus-visible {
        outline-offset: -2px;
      }
      .item .reason {
        display: block;
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small);
      }
      .item[aria-disabled="true"] {
        opacity: 0.5;
        cursor: default;
      }
    `]}constructor(){super(),this._onOutside=e=>{e.composedPath().includes(this)||this._close(!1)},this.anyShed=!1,this.dirty=!1,this.releaseActive=!1,this.t=e=>e,this._open=!1}focus(){this.shadowRoot?.querySelector(`.trigger`)?.focus()}disconnectedCallback(){super.disconnectedCallback(),document.removeEventListener(`click`,this._onOutside,!0)}_entries(){let{t:e}=this;return[{action:`export`,label:e(`admin.menu.export`),disabled:!1},{action:`import`,label:e(`admin.menu.import`),disabled:this.dirty,...this.dirty?{reason:e(`admin.menu.import_dirty`)}:{}},this.releaseActive?{action:`cancel_release`,label:e(`admin.action.cancel_release`),disabled:!1}:{action:`release_all`,label:e(`admin.menu.release_all`),disabled:!this.anyShed},{action:`open_in_ha`,label:e(`admin.settings.open_in_ha`),disabled:!1}]}_items(){return[...this.shadowRoot?.querySelectorAll(`[role=menuitem]`)??[]]}async _show(e=!1){this._open=!0,document.addEventListener(`click`,this._onOutside,!0),await this.updateComplete;let t=this._items();(e?t[t.length-1]:t[0])?.focus()}_close(e){this._open&&(this._open=!1,document.removeEventListener(`click`,this._onOutside,!0),e&&this.updateComplete.then(()=>this.focus()))}_onTrigger(){this._open?this._close(!0):this._show()}_onTriggerKey(e){this._open||(e.key===`ArrowDown`||e.key===`Enter`?(e.preventDefault(),this._show()):e.key===`ArrowUp`&&(e.preventDefault(),this._show(!0)))}_onMenuKey(e){let t=this._items(),n=t.indexOf(e.target),r=n=>{e.preventDefault(),t[(n+t.length)%t.length]?.focus()};switch(e.key){case`ArrowDown`:r(n+1);break;case`ArrowUp`:r(n-1);break;case`Home`:r(0);break;case`End`:r(t.length-1);break;case`Escape`:e.preventDefault(),e.stopPropagation(),this._close(!0);break;case`Tab`:this._close(!1)}}_choose(e){e.disabled||(this._close(!0),y(this,`ls-menu`,{action:e.action}))}render(){return g`<button
        type="button"
        class="trigger"
        aria-label=${this.t(`admin.menu.more`)}
        aria-haspopup="menu"
        aria-controls="ls-menu"
        aria-expanded=${this._open?`true`:`false`}
        @click=${()=>this._onTrigger()}
        @keydown=${e=>this._onTriggerKey(e)}
      >
        ${x(`mdi:dots-vertical`)}
      </button>
      ${this._open?g`<div
              class="menu"
              id="ls-menu"
              role="menu"
              aria-label=${this.t(`admin.menu.more`)}
              @keydown=${e=>this._onMenuKey(e)}
            >
              ${this._entries().map(e=>g`<button
                    type="button"
                    class="item"
                    role="menuitem"
                    aria-disabled=${e.disabled?`true`:_}
                    @click=${()=>this._choose(e)}
                  >
                    <span>
                      ${e.label}${e.reason===void 0?_:g`<span class="reason">${e.reason}</span>`}
                    </span>
                  </button>`)}
            </div>`:_}`}});var _0=[`overview`,`sources`,`tiers`,`loads`,`activity`,`options`],ev={overview:`admin.nav.overview`,sources:`admin.settings.section.sources`,tiers:`admin.settings.section.tiers`,loads:`admin.settings.section.loads`,activity:`admin.nav.activity`,options:`admin.settings.section.options`};function tv(e){return e===`sources`||e===`tiers`||e===`loads`||e===`options`}function nv(e,t){let{working:n}=e;if(t===`options`)return`options`;if(t in n.sources||t in n.input_groups)return`sources`;if(t in n.tiers)return`tiers`;if(t in n.loads)return`loads`}function rv(e){let t=new URLSearchParams(e),n=t.get(`section`),r=t.get(`item`);return{section:_0.find(e=>e===n),item:r===null||r===``?void 0:r,add:t.get(`add`)===`source`?`source`:void 0,page:t.get(`page`)===`import`?`import`:void 0}}function iv(e,t){let n=new URLSearchParams(e);for(let[e,r]of[[`section`,t.section],[`item`,t.item],[`add`,t.add],[`page`,t.page]])r===void 0||r===``?n.delete(e):n.set(e,r);let r=n.toString();return r===``?``:`?${r}`}var av={overview:`mdi:view-dashboard-outline`,sources:`mdi:flash`,tiers:`mdi:format-list-numbered`,loads:`mdi:power-plug`,activity:`mdi:timer-outline`,options:`mdi:cog`};b(`ls-admin-nav`,class extends v{static{this.properties={current:{attribute:!1},badges:{attribute:!1},variant:{type:String},t:{attribute:!1}}}static{this.styles=[S,o`
      :host {
        display: block;
      }
      nav {
        display: flex;
        flex-direction: column;
      }
      button {
        display: flex;
        align-items: center;
        gap: var(--ls-space-3);
        inline-size: 100%;
        min-block-size: 48px;
        text-align: start;
        border: 0;
        background: transparent;
        color: var(--ls-text);
        font: inherit;
      }
      .side {
        gap: 2px;
        padding: 6px;
        background: var(--ls-surface);
        border: 1px solid var(--ls-divider);
        border-radius: var(--ls-radius);
      }
      .side button {
        gap: var(--ls-space-2);
        padding-block: 10px;
        padding-inline: 8px;
        border-radius: 10px;
      }
      .side button[aria-current="page"] {
        background: rgba(var(--rgb-primary-color, 3, 169, 244), 0.12);
        color: var(--ls-accent);
        font-weight: 500;
      }
      .list {
        padding-block: 4px;
        padding-inline: 10px;
        background: var(--ls-surface);
        border: 1px solid var(--ls-divider);
        border-radius: var(--ls-radius);
      }
      .list button {
        padding-block: 12px;
        padding-inline: 4px;
        border-radius: 0;
        border-block-start: 1px solid var(--ls-divider);
      }
      .list button:first-child {
        border-block-start: 0;
      }
      .label {
        flex: 1 1 auto;
        min-inline-size: 0;
        overflow-wrap: normal;
      }
      .sr-only {
        position: absolute;
        inline-size: 1px;
        block-size: 1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
      }
      ls-status-pill {
        flex: none;
        white-space: nowrap;
      }
      .chevron {
        color: var(--ls-text-secondary);
      }
      :host(:dir(rtl)) .chevron {
        transform: scaleX(-1);
      }
    `]}constructor(){super(),this.current=void 0,this.badges={},this.variant=`side`,this.t=e=>e}render(){return g`<nav class=${this.variant}>
      ${_0.map(e=>{let t=this.badges[e];return g`<button
          type="button"
          data-section=${e}
          aria-current=${this.current===e?`page`:_}
          @click=${()=>y(this,`ls-navigate`,{section:e})}
        >
          ${x(av[e])}
          <span class="label">${this.t(ev[e])}</span>
          ${t===void 0?_:g`<span class="sr-only">${t.accessible??t.label}</span
                  ><ls-status-pill aria-hidden="true" .tone=${t.tone} .label=${t.label}></ls-status-pill>`}
          ${this.variant===`list`?g`<span class="chevron">${x(`mdi:chevron-right`)}</span>`:_}
        </button>`})}
    </nav>`}});var ov=[`applied`,`would`,`refused`,`failed`],sv={applied:`ok`,would:`neutral`,refused:`error`,failed:`error`},cv={tier_off:`mdi:format-list-numbered`,tier_on:`mdi:format-list-numbered`,gen_start:`mdi:engine`,gen_stop:`mdi:engine`,floor_reset:`mdi:battery-alert`},lv=`mdi:power-plug`,uv=new Set([`gen_start`,`gen_stop`]);function dv(e){return e.startsWith(`would_`)?`would`:e===`applied`||e===`already_off`||e===`was_off`||e===`no_snapshot`?`applied`:e===`snapshot_unavailable`?`refused`:`failed`}b(`ls-admin-trace`,class extends v{static{this.properties={records:{attribute:!1},now:{attribute:!1},t:{attribute:!1},lang:{type:String},target:{state:!0},outcome:{state:!0},showForget:{state:!0}}}static{this.styles=[...C,o`
      :host {
        display: block;
      }
      .ls-filters {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--ls-space-3);
        margin-block-end: var(--ls-space-3);
      }
      .ls-target {
        display: inline-flex;
        align-items: center;
        gap: var(--ls-space-2);
        font-size: var(--ls-font-small);
      }
      ls-segmented {
        flex: 1 1 320px;
        min-inline-size: 0;
      }
      /* On a phone the five words wrap at the space, never inside a word. */
      ls-segmented::part(segment) {
        overflow-wrap: normal;
        word-break: normal;
        min-inline-size: min-content;
        padding-inline: var(--ls-space-1);
      }
      .ls-check {
        display: inline-flex;
        align-items: center;
        gap: var(--ls-space-2);
        min-block-size: 48px;
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small);
      }
      .ls-check input {
        inline-size: 20px;
        block-size: 20px;
        margin: 0;
      }
      .ls-day {
        margin-block: var(--ls-space-3) var(--ls-space-1);
        margin-inline: 0;
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small);
        font-weight: 500;
      }
      section.ls-group:first-child .ls-day {
        margin-block-start: 0;
      }
      li.ls-row {
        display: flex;
        align-items: center;
        gap: var(--ls-space-3);
        padding-block: var(--ls-space-2);
        border-block-end: 0;
        border-block-start: 1px solid var(--ls-divider);
      }
      .ls-time {
        flex: none;
        inline-size: 56px;
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small);
        white-space: nowrap;
      }
      .ls-action-icon {
        display: inline-flex;
        flex: none;
        align-items: center;
        justify-content: center;
        inline-size: 28px;
        block-size: 28px;
        border-radius: 50%;
        background: color-mix(in srgb, var(--ls-text-secondary) 16%, transparent);
        color: var(--ls-text-secondary);
        --mdc-icon-size: 16px;
      }
      .ls-action-icon.ls-generator {
        background: color-mix(in srgb, var(--ls-info) 16%, transparent);
        color: var(--ls-info);
      }
      .ls-what {
        flex: 1 1 0;
        min-inline-size: 0;
      }
      .ls-title {
        overflow-wrap: anywhere;
      }
      .ls-reason {
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small);
        overflow-wrap: anywhere;
      }
      li.ls-row ls-status-pill {
        flex: none;
      }
    `]}constructor(){super(),this.now=new Date,this.t=e=>e,this.lang=`en`,this.target=`all`,this.outcome=`all`,this.showForget=!1}targetName(e){return e.target_name===``?this.t(`admin.trace.target_removed`):e.target_name}rowTitle(e){let t=`admin.trace.action.${e.action}`,n=this.targetName(e),r=this.t(t,{target:n});return r===t?`${n}: ${e.action}`:r}sentence(e){let[t=``]=Array.from(e);return t.toLocaleUpperCase(this.lang)+e.slice(t.length)}dayOf(e){let t=new Date(e);if(Number.isNaN(t.getTime()))return{key:``,heading:``};let n=new Date(this.now);n.setDate(n.getDate()-1);let r=t.toDateString();return r===this.now.toDateString()?{key:r,heading:this.t(`admin.trace.day.today`)}:r===n.toDateString()?{key:r,heading:this.t(`admin.trace.day.yesterday`)}:{key:r,heading:pl(e,this.now,this.lang)}}groups(e){let t=[];for(let n of e){let e=this.dayOf(n.time),r=t[t.length-1];r!==void 0&&r.key===e.key?r.records.push(n):t.push({...e,records:[n]})}return t}row(e){let t=dv(e.outcome),n=cv[e.action]??lv,r=uv.has(e.action);return g`<li class="ls-row ls-item" data-action=${e.action}>
      <time class="ls-time" datetime=${e.time}>${fl(e.time,this.lang)}</time>
      <span class="ls-action-icon ${r?`ls-generator`:``}">${x(n)}</span>
      <div class="ls-what">
        <div class="ls-title">${this.rowTitle(e)}</div>
        ${e.reason_text===``?_:g`<div class="ls-reason">${this.sentence(e.reason_text)}</div>`}
      </div>
      <ls-status-pill .tone=${sv[t]} .label=${this.t(`admin.trace.filter.${t}`)}></ls-status-pill>
    </li>`}showAll(){this.target=`all`,this.outcome=`all`}render(){let e=this.t,t=(Array.isArray(this.records)?this.records:[]).filter(e=>this.showForget||e.action!==`forget`),n=new Map;for(let e of t)n.has(e.target)||n.set(e.target,this.targetName(e));let r=t.filter(e=>(this.target===`all`||e.target===this.target)&&(this.outcome===`all`||dv(e.outcome)===this.outcome)).sort((e,t)=>t.seq-e.seq),i=[{value:`all`,label:e(`admin.trace.filter.all`)},...ov.map(t=>({value:t,label:e(`admin.trace.filter.${t}`)}))];return g`
      <div class="ls-filters">
        <label class="ls-target"
          >${e(`admin.trace.filter_target`)}
          <select
            name="target"
            .value=${this.target}
            @change=${e=>this.target=e.target.value}
          >
            <option value="all">${e(`admin.trace.filter.all`)}</option>
            ${[...n].sort((e,t)=>e[1].localeCompare(t[1],this.lang)).map(([e,t])=>g`<option value=${e} ?selected=${e===this.target}>${t}</option>`)}
          </select></label
        >
        <ls-segmented
          .options=${i}
          .value=${this.outcome}
          .label=${e(`admin.trace.filter_outcome`)}
          @ls-segmented-change=${e=>this.outcome=e.detail.value}
        ></ls-segmented>
        <label class="ls-check"
          ><input
            type="checkbox"
            name="forget"
            .checked=${this.showForget}
            @change=${e=>this.showForget=e.target.checked}
          />${e(`admin.trace.show_forget`)}</label
        >
      </div>
      <ls-card>
        ${t.length===0?g`<ls-empty-state
                variant="nothing-yet"
                icon="mdi:history"
                .heading=${e(`admin.trace.empty.nothing.title`)}
                .text=${e(`admin.trace.empty.nothing.text`)}
              ></ls-empty-state>`:r.length===0?g`<ls-empty-state
                  variant="no-results"
                  icon="mdi:filter-off-outline"
                  .heading=${e(`admin.trace.empty.none.title`)}
                  .text=${e(`admin.trace.empty.none.text`)}
                  .actionLabel=${e(`admin.trace.show_all`)}
                  @ls-empty-action=${()=>this.showAll()}
                ></ls-empty-state>`:this.groups(r).map(e=>g`<section class="ls-group">
                      ${e.heading===``?_:g`<h3 class="ls-day">${e.heading}</h3>`}
                      <ul>
                        ${e.records.map(e=>this.row(e))}
                      </ul>
                    </section>`)}
      </ls-card>
    `}}),b(`ls-admin-status-card`,class extends v{static{this.properties={overview:{attribute:!1},t:{attribute:!1},lang:{type:String}}}static{this.styles=[S,o`
      :host {
        display: block;
      }
      .sec {
        margin-block-start: var(--ls-space-2);
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small);
        overflow-wrap: anywhere;
      }
    `]}constructor(){super(),this.t=e=>e,this.lang=`en`}render(){let e=this.overview;if(e===void 0)return _;let{t,lang:n}=this,r=d0(e,t,n),i=ou(e),a=[i===``?t(`admin.power.unknown`):i,cu(e,n,t,!1)];return e.monitor_only&&a.push(t(`admin.status.monitor_only`)),g`<ls-card>
      <ls-status-pill .tone=${r.tone} .label=${r.label}></ls-status-pill>
      <div class="sec">
        ${a.filter(e=>e!==``).map((e,t)=>g`${t===0?_:` · `}<bdi>${e}</bdi>`)}
      </div>
    </ls-card>`}}),b(`ls-admin-change-bar`,class extends v{static{this.properties={count:{type:Number},problems:{type:Number},canSave:{type:Boolean},saving:{type:Boolean},busy:{type:Boolean},notice:{type:String},conflict:{type:Boolean},conflictNames:{attribute:!1},narrow:{type:Boolean},t:{attribute:!1}}}static{this.styles=[...C,o`
      :host {
        display: block;
        position: sticky;
        inset-block-end: 0;
        z-index: 3;
      }
      .ls-bar {
        display: flex;
        align-items: center;
        gap: var(--ls-gap);
        margin-block-start: var(--ls-space-3);
        padding-block: 8px;
        padding-inline: 12px;
        background: var(--ls-surface);
        border: 1px solid var(--ls-divider);
        border-radius: 12px;
        box-shadow: 0 -2px 8px rgba(0, 0, 0, 0.06);
      }
      .ls-bar.ls-narrow {
        flex-wrap: wrap;
      }
      .ls-bar-text {
        flex: 1 1 16ch;
        min-inline-size: 0;
        overflow-wrap: anywhere;
      }
      .ls-bar-problem {
        color: var(--ls-error);
      }
      .ls-bar-actions {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--ls-space-2);
      }
      .ls-bar button {
        min-block-size: 48px;
        min-inline-size: 48px;
        padding-inline: 14px;
        border: 0;
        border-radius: 24px;
        background: transparent;
        color: var(--ls-accent);
        font-weight: 500;
      }
      .ls-bar button.ls-bar-save {
        background: var(--ls-accent);
        color: var(--text-primary-color, #fff);
      }
      .ls-bar button:disabled {
        opacity: 0.5;
        cursor: default;
      }
      .ls-conflict {
        font-weight: 600;
      }
    `]}constructor(){super(),this.count=0,this.problems=0,this.canSave=!1,this.saving=!1,this.busy=!1,this.notice=`none`,this.conflict=!1,this.conflictNames=[],this.narrow=!1,this.t=e=>e}tell(e){y(this,e,void 0)}counts(){let{t:e}=this,t=this.count===1?e(`admin.settings.count_one`):e(`admin.settings.count`,{count:this.count});return this.problems===0?g`${t}`:g`${t} · <span class="ls-bar-problem">${this.problems===1?e(`admin.settings.problem_count_one`):e(`admin.settings.problem_count`,{count:this.problems})}</span>`}render(){let{t:e}=this;return g`<div class=${`ls-bar ${this.narrow?`ls-narrow`:``}`} role="region" aria-label=${e(`admin.settings.changes_region`)}>
      ${this.conflict?g`<div class="ls-bar-text ls-conflict" role="alert">
              ${x(`mdi:alert-circle-outline`)} ${e(`admin.settings.conflict`)}
              <bdi>${this.conflictNames.join(`, `)}</bdi>
            </div>`:_}
      <div class="ls-bar-text" role="status" aria-live="polite">${this.counts()}</div>
      <div class="ls-bar-actions">
        ${this.conflict?g`<button type="button" ?disabled=${this.busy} @click=${()=>this.tell(`ls-reload`)}>
                ${e(`admin.settings.reload`)}
              </button>`:_}
        ${this.conflict&&this.notice===`conflict`?g`<button type="button" @click=${()=>this.tell(`ls-keep-editing`)}>
                ${e(`admin.settings.keep_editing`)}
              </button>`:_}
        ${this.problems>0&&!this.conflict?g`<button type="button" @click=${()=>this.tell(`ls-show-problems`)}>
                ${e(`admin.settings.show`)}
              </button>`:_}
        <button type="button" ?disabled=${this.busy} @click=${()=>this.tell(`ls-discard`)}>
          ${e(`admin.settings.discard`)}
        </button>
        <button type="button" class="ls-bar-save" ?disabled=${!this.canSave} @click=${()=>this.tell(`ls-save`)}>
          ${this.saving?e(`admin.settings.saving`):e(`admin.settings.save`)}
        </button>
      </div>
    </div>`}}),b(`ls-admin-item-header`,class extends v{static{this.properties={icon:{type:String},level:{attribute:!1},name:{type:String},kind:{type:String},pill:{attribute:!1},menu:{attribute:!1},variant:{type:String,reflect:!0},t:{attribute:!1},_open:{state:!0}}}static{this.styles=[S,o`
      :host {
        display: block;
      }
      .bar {
        display: flex;
        align-items: center;
        gap: var(--ls-space-2);
        min-block-size: 56px;
      }
      :host([variant="bar"]) .bar {
        padding-inline: 8px;
        background: var(--app-header-background-color, var(--ls-surface));
        color: var(--app-header-text-color, var(--ls-text));
        border-block-end: 1px solid var(--ls-divider);
      }
      .icon-button {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex: none;
        min-block-size: 48px;
        min-inline-size: 48px;
        padding: 0;
        border: 0;
        border-radius: 50%;
        background: transparent;
        color: inherit;
      }
      :host(:dir(rtl)) .back .ls-icon {
        transform: scaleX(-1);
      }
      .ico,
      .lvl {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex: none;
        inline-size: 32px;
        block-size: 32px;
        box-sizing: border-box;
        border-radius: 50%;
        background: color-mix(in srgb, var(--ls-accent) 16%, transparent);
        color: var(--ls-accent);
        --mdc-icon-size: 20px;
      }
      .lvl {
        inline-size: 24px;
        block-size: 24px;
        background: var(--ls-divider);
        color: var(--ls-text-secondary);
        font-size: 12px;
        font-weight: 600;
      }
      .name {
        flex: 1 1 auto;
        min-inline-size: 0;
        margin: 0;
        font-size: 20px;
        font-weight: 500;
        overflow-wrap: anywhere;
      }
      :host([variant="bar"]) .name {
        font-size: 18px;
      }
      .pill-row {
        padding-block: 8px 0;
        padding-inline: 16px;
      }
      .menu-wrap {
        position: relative;
        flex: none;
      }
      .menu {
        position: absolute;
        inset-inline-end: 0;
        inset-block-start: 100%;
        z-index: 5;
        inline-size: max-content;
        min-inline-size: 220px;
        max-inline-size: min(320px, 90vw);
        padding-block: 6px;
        background: var(--ls-surface);
        color: var(--ls-text);
        border: 1px solid var(--ls-divider);
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
      }
      .item {
        display: flex;
        align-items: center;
        inline-size: 100%;
        box-sizing: border-box;
        min-block-size: 48px;
        text-align: start;
        border: 0;
        border-radius: 0;
        padding-block: 9px;
        padding-inline: 16px;
        background: transparent;
        color: var(--ls-text);
        font-weight: 400;
      }
      .item.danger {
        color: var(--ls-error);
      }
      .name:focus {
        outline: none;
      }
      .item:focus-visible {
        outline-offset: -2px;
      }
    `]}constructor(){super(),this._onOutside=e=>{e.composedPath().includes(this)||this._close(!1)},this.name=``,this.kind=`source`,this.menu={revert:!0,openInHa:!0,remove:!0},this.variant=`page`,this.t=e=>e,this._open=!1}disconnectedCallback(){super.disconnectedCallback(),document.removeEventListener(`click`,this._onOutside,!0)}focus(){this.shadowRoot?.querySelector(`.trigger`)?.focus()}focusTitle(){this.shadowRoot?.querySelector(`h2.name`)?.focus()}_entries(){let{t:e,menu:t}=this,n=[];return t.revert&&n.push({action:`revert`,label:e(`admin.item.revert.${this.kind}`),danger:!1}),t.openInHa&&n.push({action:`open_in_ha`,label:e(`admin.settings.open_in_ha`),danger:!1}),t.remove&&n.push({action:`remove`,label:e(`admin.settings.remove`),danger:!0}),n}_items(){return[...this.shadowRoot?.querySelectorAll(`[role=menuitem]`)??[]]}async _show(e=!1){this._open=!0,document.addEventListener(`click`,this._onOutside,!0),await this.updateComplete;let t=this._items();(e?t[t.length-1]:t[0])?.focus()}_close(e){this._open&&(this._open=!1,document.removeEventListener(`click`,this._onOutside,!0),e&&this.updateComplete.then(()=>this.focus()))}_onTriggerKey(e){this._open||(e.key===`ArrowDown`||e.key===`Enter`?(e.preventDefault(),this._show()):e.key===`ArrowUp`&&(e.preventDefault(),this._show(!0)))}_onMenuKey(e){let t=this._items(),n=t.indexOf(e.target),r=n=>{e.preventDefault(),t[(n+t.length)%t.length]?.focus()};switch(e.key){case`ArrowDown`:r(n+1);break;case`ArrowUp`:r(n-1);break;case`Home`:r(0);break;case`End`:r(t.length-1);break;case`Escape`:e.preventDefault(),e.stopPropagation(),this._close(!0);break;case`Tab`:this._close(!1)}}_choose(e){let t=this.shadowRoot?.querySelector(`.trigger`);this._close(!0),t!=null&&y(this,`ls-item-menu`,{action:e.action,trigger:t})}render(){let{t:e}=this,t=this._entries(),n=e(`admin.item.menu_label`,{name:this.name});return g`<div class="bar">
        <button
          type="button"
          class="icon-button back"
          aria-label=${e(`admin.nav.back`)}
          @click=${()=>y(this,`ls-back`,void 0)}
        >
          ${x(`mdi:arrow-left`)}
        </button>
        ${this.level===void 0?this.icon===void 0?_:g`<span class="ico">${x(this.icon)}</span>`:g`<span class="lvl" data-level>${this.level}</span>`}
        <h2 class="name" tabindex="-1"><bdi>${this.name}</bdi></h2>
        ${this.variant===`page`&&this.pill!==void 0?g`<ls-status-pill .tone=${this.pill.tone} .label=${this.pill.text}></ls-status-pill>`:_}
        ${t.length===0?_:g`<div class="menu-wrap">
                <button
                  type="button"
                  class="icon-button trigger"
                  aria-label=${n}
                  aria-haspopup="menu"
                  aria-controls="ls-item-menu"
                  aria-expanded=${this._open?`true`:`false`}
                  @click=${()=>this._open?this._close(!0):void this._show()}
                  @keydown=${e=>this._onTriggerKey(e)}
                >
                  ${x(`mdi:dots-vertical`)}
                </button>
                ${this._open?g`<div
                        class="menu"
                        id="ls-item-menu"
                        role="menu"
                        aria-label=${n}
                        @keydown=${e=>this._onMenuKey(e)}
                      >
                        ${t.map(e=>g`<button
                              type="button"
                              class="item ${e.danger?`danger`:``}"
                              role="menuitem"
                              data-action=${e.action}
                              @click=${()=>this._choose(e)}
                            >
                              ${e.label}
                            </button>`)}
                      </div>`:_}
              </div>`}
      </div>
      ${this.variant===`bar`&&this.pill!==void 0?g`<div class="pill-row">
              <ls-status-pill .tone=${this.pill.tone} .label=${this.pill.text}></ls-status-pill>
            </div>`:_}`}});var fv=(e,t,n)=>{let r=new Map;for(let i=t;i<=n;i++)r.set(e[i],i);return r},pv=fn(class extends pn{constructor(e){if(super(e),e.type!==dn.CHILD)throw Error(`repeat() can only be used in text expressions`)}dt(e,t,n){let r;n===void 0?n=t:t!==void 0&&(r=t);let i=[],a=[],o=0;for(let t of e)i[o]=r?r(t,o):o,a[o]=n(t,o),o++;return{values:a,keys:i}}render(e,t,n){return this.dt(e,t,n).values}update(e,[t,n,r]){let i=rr(e),{values:a,keys:o}=this.dt(t,n,r);if(!Array.isArray(i))return this.ut=o,a;let s=this.ut??=[],c=[],l,u,d=0,f=i.length-1,p=0,m=a.length-1;for(;d<=f&&p<=m;)if(i[d]===null)d++;else if(i[f]===null)f--;else if(s[d]===o[p])c[p]=er(i[d],a[p]),d++,p++;else if(s[f]===o[m])c[m]=er(i[f],a[m]),f--,m--;else if(s[d]===o[m])c[m]=er(i[d],a[m]),_n(e,c[m+1],i[d]),d++,m--;else if(s[f]===o[p])c[p]=er(i[f],a[p]),_n(e,i[d],i[f]),f--,p++;else if(l===void 0&&(l=fv(o,p,m),u=fv(s,d,f)),l.has(s[d])){if(l.has(s[f])){let t=u.get(o[p]),n=t===void 0?null:i[t];if(n===null){let t=_n(e,i[d]);er(t,a[p]),c[p]=t}else c[p]=er(n,a[p]),_n(e,i[d],n),i[t]=null;p++}else ir(i[f]),f--}else ir(i[d]),d++;for(;p<=m;){let t=_n(e,c[m+1]);er(t,a[p]),c[p++]=t}for(;d<=f;){let e=i[d++];e!==null&&ir(e)}return this.ut=o,nr(e,c),dt}});function Q(e){return e.kind===`field`?e.field:e.piece}b(`ls-admin-item-editor`,class e extends v{static{this.properties={fields:{attribute:!1},env:{attribute:!1},errors:{attribute:!1},errorLimits:{attribute:!1},resetKey:{attribute:!1},disabled:{type:Boolean},gateOn:{state:!0},openMore:{state:!0},openCards:{state:!0}}}static{this.styles=[eu,...C,o`
      section,
      details {
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding-block: 8px;
      }
      details {
        border-block-start: 1px solid var(--ls-divider);
      }
      .ls-topic-title {
        margin: 0;
        font-size: 1rem;
        font-weight: 600;
      }
      summary {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        min-block-size: 48px;
        cursor: pointer;
      }
      summary:focus-visible {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
      ls-alert.ls-top {
        display: block;
        margin-block-end: 12px;
      }
      .ls-cards {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
        gap: 16px;
        align-items: start;
      }
      .ls-cards > .ls-wide {
        grid-column: 1 / -1;
      }
      .ls-wide ls-admin-field,
      .ls-wide ls-admin-entity-picker {
        max-inline-size: 32rem;
      }
      .ls-card-body {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .ls-card-help {
        margin: 0;
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small, 0.875rem);
        overflow-wrap: anywhere;
      }
      .ls-sub {
        margin-block: 8px 0;
        margin-inline: 0;
        padding-block-start: 16px;
        border-block-start: 1px solid var(--ls-divider);
        font-size: 1rem;
        font-weight: 600;
      }
      .ls-pair {
        display: flex;
        flex-wrap: wrap;
        gap: 0 16px;
      }
      .ls-pair > * {
        flex: 1 1 140px;
        min-inline-size: 0;
      }
      .ls-disclosure {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        align-self: flex-start;
        box-sizing: border-box;
        min-block-size: 48px;
        padding-inline: 4px;
        font: inherit;
        color: var(--ls-accent);
        background: transparent;
        border: 0;
        cursor: pointer;
      }
      .ls-disclosure:focus-visible {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
      .ls-readonly {
        display: flex;
        flex-direction: column;
        gap: 4px;
        padding-block: 4px;
      }
      .ls-readonly .ls-field-label {
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small, 0.875rem);
        font-weight: 500;
      }
      .ls-readonly .ls-help {
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small, 0.875rem);
      }
      .ls-band-line {
        margin: 0;
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small, 0.875rem);
      }
      .ls-error {
        color: var(--ls-error);
        font-weight: 600;
        overflow-wrap: anywhere;
      }
    `]}constructor(){super(),this.errors={},this.errorLimits={},this.disabled=!1,this.gateOn=new Set,this.openMore=new Set,this.openCards=new Set}static withKey(e,t,n){let r=new Set(e);return n?r.add(t):r.delete(t),r}static moreId(e){return e.split(`.`).pop()??e}layout(){let{ctx:e,item:t}=this.env,n=this.fields.fields.map(e=>({kind:`field`,field:e}));for(let e of this.fields.special??[]){let t=e.before===void 0?-1:n.findIndex(t=>t.kind===`field`&&t.field.key===e.before);n.splice(t<0?n.length:t,0,{kind:`piece`,piece:e})}let r=n.map(n=>n.kind===`field`?f1(n.field,e,t):n.piece.visible===void 0||n.piece.visible(this.env)),i=new Set(n.flatMap((e,t)=>e.kind===`piece`&&r[t]===!0?e.piece.own??[]:[])),{byField:a,top:o}=lo(Object.fromEntries(Object.entries(this.errors).filter(([e])=>!i.has(e))),n.map((e,t)=>({errorKeys:e.kind===`field`?co(e.field):e.piece.errorKeys,visible:r[t]??!1})));return{entries:n,visible:r,byField:a,top:o}}gateIsOn(e,t,n){if(t?.gate===void 0)return!0;let r=A(this.env.item,t.gate.key);return n||!k(r)||this.gateOn.has(`${this.env.id}:${e}`)}async focusField(t){if(await this.updateComplete,this.env===void 0||this.fields===void 0)return!1;let{entries:n,visible:r}=this.layout(),i=n.findIndex(e=>e.kind===`field`&&e.field.key===t);i<0&&(i=n.findIndex(e=>e.kind===`piece`&&e.piece.refs?.includes(t)));let a=n[i];if(a===void 0||r[i]!==!0)return!1;let o=Q(a);if(this.fields.cards===!0){let t=this.env.id;this.fields.topicSpecs?.[o.topic]?.gate!==void 0&&(this.gateOn=e.withKey(this.gateOn,`${t}:${o.topic}`,!0)),o.more!==void 0&&(this.openMore=e.withKey(this.openMore,`${t}:${o.topic}:${e.moreId(o.more)}`,!0)),o.advanced===!0&&(this.openCards=e.withKey(this.openCards,`${t}:${o.topic}`,!0))}else{let e=this.renderRoot.querySelector(`[data-topic="${o.topic}"] details`);e!==null&&(e.open=!0)}if(a.kind===`piece`){await this.updateComplete;let e=await this.renderRoot.querySelector(`[data-piece="${a.piece.key}"]`)?.focusTarget?.(t)??null;return e!==null&&(await this.focusControl(e),!0)}await this.updateComplete;let s=this.renderRoot.querySelector(`[data-field="${t}"]`);return s!==null&&(await this.focusControl(s),!0)}async focusControl(e){await e.updateComplete,(e.shadowRoot?.querySelector(`input, select, textarea, button, ls-switch, ls-segmented, [tabindex]`)??e).focus()}async focusFirst(){await this.updateComplete;let e=this.renderRoot,t=e.querySelector(`[data-invalid], .ls-error`),n=(t?.classList.contains(`ls-error`)?t.previousElementSibling:t)??e.querySelector(`ls-admin-field, ls-admin-entity-picker, input, select, button, textarea`);n!==null&&await this.focusControl(n)}emitChange(e,t){y(this,`ls-item-change`,{id:this.env.id,key:e,value:t})}onFieldChange(e,t){t.stopPropagation();let{ctx:n,item:r}=this.env,i=t.detail.value;k(i)&&e.clearable===!1&&(i=d1(e,n,r)??null),this.emitChange(e.key,i)}onFieldPending(e,t){t.stopPropagation(),y(this,`ls-item-pending`,{id:this.env.id,key:e.key,pending:t.detail.pending})}choicesOf(e){let{choices:t}=e,{ctx:n,draft:r,t:i}=this.env;if(t===void 0)return[];if(t===`tier_sources`)return n.tier_sources.map(e=>({value:e.id,label:e.name??e.id}));if(t===`tiers`){let e=e=>{let t=r.working.tiers[e]?.level;return typeof t==`number`?t:2**53-1};return Object.keys(r.working.tiers).filter(e=>!r.removed.has(e)).sort((t,n)=>e(t)-e(n)).map(e=>{let t=r.working.tiers[e]?.name,n=r.working.tiers[e]?.level;return{value:e,label:typeof t==`string`&&t!==``?t:e,...typeof n==`number`?{badge:String(n)}:{}}})}return typeof t==`function`?u1(t,this.env)??[]:t.map(e=>({value:e.value,label:i(e.label)}))}readings(e){if(typeof e!=`string`)return{};let t=this.env.hass.states[e];if(t===void 0||t.state===`unavailable`||t.state===`unknown`)return{};let n=t.attributes.unit_of_measurement;return{[e]:`${t.state}${typeof n==`string`&&n!==``?` ${n}`:``}`}}renderField(e,t){let{ctx:n,item:r,t:i,lang:a}=this.env,o=A(r,e.key),s=o===void 0?null:o,c=i(e.label),l=e.help===void 0?``:typeof e.help==`function`?e.help(this.env)??``:i(e.help),u={onChange:t=>this.onFieldChange(e,t),onPending:t=>this.onFieldPending(e,t)};if(e.control===`sensor`)return g`<ls-admin-entity-picker
        .hass=${this.env.hass}
        .filter=${e.filter??{}}
        .usedBy=${e.key===`entity_id`?this.env.usedBy??{}:{}}
        ?multiple=${e.multiple===!0}
        data-field=${e.key}
        ?data-invalid=${t!==``}
        .value=${s}
        .label=${c}
        .error=${t}
        .help=${l}
        .secondary=${e.secondary??``}
        .display=${e.display===`chip`?`chip`:``}
        .valueText=${this.readings(s)}
        .addLabel=${e.addLabel===void 0?``:i(e.addLabel)}
        .t=${i}
        .lang=${a}
        ?disabled=${this.disabled}
        @ls-field-change=${u.onChange}
      ></ls-admin-entity-picker>`;let d=d1(e,n,r);return g`<ls-admin-field
      .control=${e.control}
      data-field=${e.key}
      ?data-invalid=${t!==``}
      ?multiple=${e.multiple===!0}
      .label=${c}
      .value=${s}
      .shownDefault=${d??null}
      ?isDefault=${k(s)&&d!==void 0}
      .unit=${u1(e.unit,this.env)??``}
      .step=${e.step===void 0?``:String(e.step)}
      .scale=${e.scale??1}
      .choices=${this.choicesOf(e)}
      .error=${t}
      .help=${l}
      .placeholder=${e.placeholder===void 0?``:i(e.placeholder)}
      .display=${e.display??``}
      .addLabel=${e.addLabel===void 0?``:i(e.addLabel)}
      ?labelHidden=${e.labelHidden===!0}
      .t=${i}
      .lang=${a}
      .resetKey=${this.resetKey}
      ?disabled=${this.disabled}
      @ls-field-change=${u.onChange}
      @ls-field-pending=${u.onPending}
    ></ls-admin-field>`}renderTopic(e,t,n){let{t:r}=this.env,i=pv(t,({entry:e})=>e.kind===`field`?`f:${e.field.key}`:`p:${e.piece.key}`,({entry:e,index:t})=>{let r=this.placedText(n.get(t),e);return e.kind===`field`?this.renderField(e.field,r):g`${e.piece.render(this.pieceEnv(e.piece),(e,t)=>this.emitChange(e,t))}${r===``?_:g`<div class="ls-error" role="alert">${r}</div>`}`}),a=r(`admin.settings.topic.${this.fields.type}.${e}`);return t.every(({entry:e})=>e.kind===`field`?e.field.advanced===!0:e.piece.advanced===!0)?g`<section data-topic=${e}>
      <details ?open=${t.some(({index:e})=>n.has(e))}>
        <summary>
          <span class="ls-topic-title">${a}</span>
          <span class="ls-secondary">${r(`admin.settings.advanced`)}</span>
        </summary>
        ${i}
      </details>
    </section>`:g`<section data-topic=${e}>
        <h3 class="ls-topic-title">${a}</h3>
        ${i}
      </section>`}placedText(e,t){if(e===void 0)return``;let{t:n,lang:r}=this.env,i={};if(t?.kind===`field`){let e=u1(t.field.unit,this.env)??``;i={...t.field.scale===void 0?{}:{scale:t.field.scale},...e===``?{}:{unit:e}}}else t?.kind===`piece`&&(i=t.piece.limitDisplay?.(this.env)??{});return D(n,e.code,this.errorLimits[e.key],{...i,lang:r})}pieceEnv(e){if(e.own===void 0)return this.env;let t=t=>e.own.includes(t),n=Object.fromEntries(Object.entries(this.errors).filter(([e])=>t(e))),r=Object.fromEntries(Object.entries(this.errorLimits).filter(([e])=>t(e)));return{...this.env,errors:n,errorLimits:r}}renderEntry(e,t){return e.kind===`field`?this.renderField(e.field,t):g`${e.piece.render(this.pieceEnv(e.piece),(e,t)=>this.emitChange(e,t))}${t===``?_:g`<div class="ls-error" role="alert">${t}</div>`}`}renderRows(e,t){let{t:n}=this.env,r=({entry:e,index:n})=>this.renderEntry(e,this.placedText(t.get(n),e)),i=[];for(let t=0;t<e.length;t++){let n=e[t],a=e[t+1];if(Q(n.entry).pair===`group`){let a=t+1;for(;a<e.length&&Q(e[a].entry).pair===`group`;)a++;let o=e.slice(t,a);i.push(o.length===1?r(n):g`<div class="ls-pair">${o.map(r)}</div>`),t=a-1}else Q(n.entry).pair===!0&&a!==void 0&&Q(a.entry).pair===!0?(i.push(g`<div class="ls-pair">${r(n)}${r(a)}</div>`),t++):i.push(r(n))}return i}renderCard(t,n,r){let{t:i,id:a}=this.env,o=this.fields.topicSpecs?.[t],s=i(`admin.settings.topic.${this.fields.type}.${t}`),c=n.some(({index:e})=>r.has(e)),l=o?.help===void 0?_:g`<p class="ls-card-help">${i(o.help)}</p>`,u=`${a}:${t}`;if(o?.bare===!0)return g`<div data-card=${t} class=${o.wide===!0?`ls-wide`:``}>
        ${this.renderRows(n,r)}
      </div>`;if(n.every(({entry:e})=>Q(e).advanced===!0)){let i=c||this.openCards.has(u);return g`<ls-card data-card=${t} class=${i||o?.wide===!0?`ls-wide`:``}>
        <div class="ls-card-body">
          <button
            type="button"
            class="ls-disclosure"
            data-toggle
            aria-expanded=${i?`true`:`false`}
            @click=${()=>{this.openCards=e.withKey(this.openCards,u,!i)}}
          >
            ${_l(i)}<strong>${s}</strong>
          </button>
          ${l} ${i?this.renderRows(n,r):_}
        </div>
      </ls-card>`}let d=n,f=_,p=_;if(o?.gate!==void 0){let n=this.gateIsOn(t,o,c),{key:r}=o.gate;f=g`<ls-switch
        data-gate=${t}
        .checked=${n}
        .label=${i(o.gate.label)}
        .description=${n?``:i(o.gate.helpOff)}
        ?disabled=${this.disabled}
        @ls-switch-change=${t=>{t.stopPropagation(),t.detail.checked?this.gateOn=e.withKey(this.gateOn,u,!0):(this.gateOn=e.withKey(this.gateOn,u,!1),this.emitChange(r,null))}}
      ></ls-switch>`,n||(d=[],p=_)}let m=[],ee=[];for(let e of d){let t=Q(e.entry).sub,n=ee.find(e=>e.sub===t);n===void 0&&(n={sub:t,entries:[]},ee.push(n)),n.entries.push(e)}for(let t of ee){t.sub!==void 0&&m.push(g`<h4 class="ls-sub">${i(t.sub)}</h4>`),m.push(...this.renderRows(t.entries.filter(({entry:e})=>Q(e).more===void 0),r));let n=[...new Set(t.entries.map(({entry:e})=>Q(e).more).filter(e=>e!==void 0))];for(let a of n){let n=t.entries.filter(({entry:e})=>Q(e).more===a),o=`${u}:${e.moreId(a)}`,s=n.some(({index:e})=>r.has(e))||this.openMore.has(o);m.push(g`<button
              type="button"
              class="ls-disclosure"
              data-more=${e.moreId(a)}
              aria-expanded=${s?`true`:`false`}
              @click=${()=>{this.openMore=e.withKey(this.openMore,o,!s)}}
            >
              ${_l(s)}${i(a)}
            </button>
            ${s?this.renderRows(n,r):_}`)}}return g`<ls-card data-card=${t} .heading=${s} .level=${3} class=${o?.wide===!0?`ls-wide`:``}>
      <div class="ls-card-body">${l} ${f} ${p} ${m}</div>
    </ls-card>`}render(){if(this.env===void 0||this.fields===void 0)return _;let{t:e}=this.env,{entries:t,visible:n,byField:r,top:i}=this.layout(),a=this.fields.topics.map(e=>({topic:e,entries:t.map((e,t)=>({entry:e,index:t})).filter(({entry:t,index:r})=>n[r]===!0&&Q(t).topic===e)})).filter(e=>e.entries.length>0),o=i.length===0?_:g`<ls-alert
            class="ls-top"
            tone="error"
            role="alert"
            .text=${i.map(e=>this.placedText(e)).join(` `)}
          ></ls-alert>`;return this.fields.cards===!0?g`${o}
        <div class="ls-cards">${a.map(e=>this.renderCard(e.topic,e.entries,r))}</div>`:g`${o} ${a.map(e=>this.renderTopic(e.topic,e.entries,r))}`}}),b(`ls-admin-remove-prompt`,class extends v{static{this.properties={open:{type:Boolean},tierName:{type:String},loadNames:{attribute:!1},targets:{attribute:!1},t:{attribute:!1}}}static{this.styles=[...C,o`
      .ls-confirm {
        padding-block: 12px;
        padding-inline: 16px;
        border: 2px solid var(--ls-warning);
        border-radius: var(--ls-radius);
        background: var(--ls-surface);
      }
      .ls-confirm:focus {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
      button {
        min-block-size: 48px;
        min-inline-size: 48px;
      }
    `]}constructor(){super(),this.open=!1,this.tierName=``,this.loadNames=[],this.targets=[],this.t=e=>e}updated(e){this.open&&e.has(`open`)&&this.renderRoot.querySelector(`[role=alertdialog]`)?.focus()}keydown(e){e.key===`Escape`&&(e.stopPropagation(),y(this,`ls-cancel`,void 0))}plan(e){y(this,`ls-remove-plan`,{plan:e})}moveLoads(){let e=this.renderRoot.querySelector(`select`)?.value??this.targets[0]?.id;e!==void 0&&e!==``&&this.plan({moveTo:e})}render(){if(!this.open)return _;let{t:e}=this;return g`<div
      class="ls-confirm"
      role="alertdialog"
      tabindex="-1"
      aria-labelledby="ls-remove-title"
      aria-describedby="ls-remove-body"
      @keydown=${this.keydown}
    >
      <div class="ls-row">
        ${x(`mdi:alert-circle-outline`)}
        <strong id="ls-remove-title" class="ls-grow"
          >${e(`admin.settings.remove_tier_title`,{name:this.tierName})}</strong
        >
      </div>
      <div id="ls-remove-body" class="ls-text">
        <bdi>${this.loadNames.join(`, `)}</bdi>
      </div>
      <div class="ls-row">
        ${this.targets.length===0?_:g`<button type="button" class="ls-primary" @click=${this.moveLoads}>
                  ${e(`admin.settings.move_loads_to`)}
                </button>
                <select aria-label=${e(`admin.settings.move_loads_to`)}>
                  ${this.targets.map(e=>g`<option value=${e.id}>${e.label}</option>`)}
                </select>`}
      </div>
      <div class="ls-row">
        <button type="button" @click=${()=>this.plan(`remove-loads`)}>${e(`admin.settings.remove_loads_too`)}</button>
        <button type="button" @click=${()=>y(this,`ls-cancel`,void 0)}>${e(`admin.action.cancel`)}</button>
      </div>
    </div>`}});var mv=[`grid`,`generator`,`battery`,`solar`],hv=[`switch`,`input_boolean`,`button`,`input_button`,`script`],gv=[`sensor`,`binary_sensor`],_v=`none`,ey=N.source.sensors??{},ty=(e,t)=>e.length===t.length&&e.every(e=>t.includes(e)),ny=e=>typeof e==`string`&&e!==``;function ry(e,t,n){let r=n?e.stored.input_groups:e.working.input_groups;return Object.entries(r).filter(([r,i])=>!n&&e.removed.has(r)?!1:Array.isArray(i.members)&&i.members.includes(t)).map(([e])=>e)}b(`ls-admin-source-add`,class extends v{static{this.properties={hass:{attribute:!1},entryId:{attribute:!1},draft:{attribute:!1},ctx:{attribute:!1},t:{attribute:!1},lang:{attribute:!1},kind:{state:!0},focused:{state:!0},name:{state:!0},sensors:{state:!0},signs:{state:!0},breaker:{state:!0},sharedWith:{state:!0},canStart:{state:!0},outputEntity:{state:!0},mayStart:{state:!0},inputEntity:{state:!0},positionMap:{state:!0},stateMap:{state:!0},answer:{state:!0},errors:{state:!0},errorSensor:{state:!0},failed:{state:!0},busy:{state:!0},applied:{state:!0},conflict:{state:!0}}}static{this.styles=[...C,o`
      :host {
        display: block;
      }
      .ls-cards {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
        gap: 16px;
        align-items: start;
        margin-block-start: 16px;
      }
      .ls-body {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .ls-tiles {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
        gap: 12px;
      }
      .ls-tile {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 4px;
        box-sizing: border-box;
        min-block-size: 64px;
        padding-block: 8px;
        padding-inline: 12px;
        font: inherit;
        color: var(--ls-text);
        background: var(--ls-surface);
        border: 1px solid var(--ls-divider);
        border-radius: 12px;
        cursor: pointer;
        --mdc-icon-size: 20px;
      }
      .ls-tile[aria-checked="true"] {
        border: 2px solid var(--ls-accent);
        background: color-mix(in srgb, var(--ls-accent) 8%, var(--ls-surface));
      }
      .ls-field {
        display: flex;
        flex-direction: column;
        gap: 4px;
        min-inline-size: 0;
      }
      .ls-field-label {
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small, 0.875rem);
        font-weight: 500;
      }
      .ls-card-help,
      .ls-reason {
        margin: 0;
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small, 0.875rem);
        overflow-wrap: anywhere;
      }
      .ls-block {
        display: block;
      }
      .ls-actions,
      .ls-stale {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        padding-block: 4px;
      }
      .ls-status {
        margin-block-start: 16px;
      }
      .ls-notes p {
        margin: 0;
        padding-block: 2px;
      }
      .ls-error {
        color: var(--ls-error);
        padding-block: 4px;
        overflow-wrap: anywhere;
      }
      button {
        box-sizing: border-box;
        min-block-size: 48px;
        min-inline-size: 48px;
        padding-inline: 16px;
        font: inherit;
        color: var(--ls-text);
        background: var(--ls-surface);
        border: 1px solid var(--ls-divider);
        border-radius: var(--ls-radius);
        cursor: pointer;
      }
      button:disabled {
        cursor: default;
        opacity: 0.6;
      }
      button:focus-visible,
      input:focus-visible {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
    `]}constructor(){super(),this.capacity=null,this.sourceId=M(),this.seq=0,this.asked=``,this.onName=e=>this.onField(e,e=>this.name=typeof e==`string`?e:``),this.onBreaker=e=>this.onField(e,e=>this.change(()=>this.breaker=typeof e==`number`?e:null)),this.onNameBlur=()=>{let e=this.answer!==null||this.errors.length>0;this.name!==this.asked&&e&&!this.stale&&this.sensors.length!==0&&this.run()},this.onCanStart=e=>this.onField(e,e=>this.change(()=>this.canStart=e===!0)),this.onMayStart=e=>this.onField(e,e=>this.change(()=>this.mayStart=e===!0)),this.t=e=>e,this.lang=`en`,this.kind=null,this.focused=null,this.name=``,this.sensors=[],this.signs={},this.breaker=null,this.canStart=!1,this.outputEntity=``,this.mayStart=!1,this.inputEntity=``,this.stateMap={},this.answer=null,this.errors=[],this.errorSensor=null,this.failed=!1,this.busy=!1,this.applied=null,this.conflict=null}willUpdate(e){e.has(`draft`)&&(this.conflict=null)}firstUpdated(){this.tiles()[0]?.focus()}tiles(){return[...this.renderRoot.querySelectorAll(`[data-kind]`)]}onTileKey(e,t){let n=getComputedStyle(this).direction===`rtl`,r=e.key===`ArrowDown`||e.key===(n?`ArrowLeft`:`ArrowRight`)?1:e.key===`ArrowUp`||e.key===(n?`ArrowRight`:`ArrowLeft`)?-1:0;if(r===0)return;e.preventDefault();let i=this.kinds,a=(t+r+i.length)%i.length;this.focused=a,this.updateComplete.then(()=>this.tiles()[a]?.focus())}get kinds(){let e=Object.entries(this.draft.working.sources).some(([e,t])=>t.kind===`battery`&&!this.draft.removed.has(e));return mv.filter(t=>t!==`battery`||!e)}get usedBy(){return nd(this.draft,this.sourceId,!0)}get shareOptions(){if(!this.external)return[];let{draft:e}=this;return Object.entries(e.stored.sources).filter(([t,n])=>(n.kind===`grid`||n.kind===`generator`)&&!e.removed.has(t)).filter(([t])=>ty(ry(e,t,!1),ry(e,t,!0))).map(([e,t])=>({id:e,name:ny(t.name)?t.name:e}))}get stale(){return this.applied!==null&&!ty(this.applied,this.sensors)}get external(){return this.kind===`grid`||this.kind===`generator`}get needsOutput(){return this.kind===`generator`&&(this.canStart||(this.answer?.asks.includes(`output_entity`)??!1))}reset(e){this.seq++,this.kind=e,this.name=``,this.sensors=[],this.signs={},this.breaker=null,this.sharedWith=void 0,this.canStart=!1,this.outputEntity=``,this.mayStart=!1,this.inputEntity=``,this.positionMap=void 0,this.stateMap={},this.answer=null,this.errors=[],this.errorSensor=null,this.failed=!1,this.busy=!1,this.applied=null,this.conflict=null,this.capacity=null,this.groupId=void 0}async choose(e){if(e===this.kind)return;this.reset(e);let t=this.seq;this.busy=!0;try{let n=await pa(this.hass,this.entryId,e);if(t!==this.seq)return;if(fa(n)){this.busy=!1,this.errors=Object.values(n.errors),this.errorSensor=n.sensor;return}this.name=n.name,this.sensors=n.entity_ids,this.signs=n.signs,this.capacity=n.capacity_kwh;let r=this.shareOptions.map(e=>e.id),i=n.entity_ids.map(e=>n.shared_with[e]).find(e=>e!==void 0&&r.includes(e));if(i!==void 0&&(this.sharedWith=i,this.groupId??=M()),n.entity_ids.length===0){this.busy=!1;return}await this.run()}catch{if(t!==this.seq)return;this.busy=!1,this.failed=!0,this.answer=null}}request(){let e={kind:this.kind,name:this.name,entity_ids:this.sensors,source_id:this.sourceId,signs:this.signs};return this.groupId!==void 0&&(e.group_id=this.groupId),this.capacity!==null&&(e.capacity_kwh=this.capacity),this.external&&this.breaker!==null&&(e.breaker_a=this.breaker),this.sharedWith!==void 0&&(e.shared_with=this.sharedWith),this.kind===`generator`&&(e.can_start=this.canStart,e.household_may_start=this.mayStart,this.outputEntity!==``&&(e.output_entity=this.outputEntity)),this.inputEntity!==``&&(e.input_entity=this.inputEntity),this.positionMap!==void 0&&(e.position_map=this.positionMap),Object.keys(this.stateMap).length>0&&(e.state_map=this.stateMap),e}async run(){let e=++this.seq,t=this.sensors;this.busy=!0,this.failed=!1,this.conflict=null,this.asked=this.name;try{let n=await ha(this.hass,this.entryId,this.request());if(e!==this.seq)return;if(this.busy=!1,fa(n)){this.errors=Object.values(n.errors),this.errorSensor=n.sensor,this.answer=null;return}this.errors=[],this.errorSensor=null,this.applied=t,this.answer=n;let r=n.shared_candidate;r!==null&&this.sharedWith===void 0&&(this.shareOptions.some(e=>e.id===r.id)?(this.sharedWith=r.id,this.groupId??=M()):this.sharedWith=_v,await this.run())}catch{if(e!==this.seq)return;this.busy=!1,this.failed=!0,this.answer=null}}change(e){e(),this.run()}onPickSensors(e){e.stopPropagation(),this.seq++,this.busy=!1;let t=e.detail.value;this.sensors=Array.isArray(t)?t.map(String):[],this.answer=null,this.errors=[],this.errorSensor=null,this.failed=!1,this.stateMap={}}onReverse(e){e.stopPropagation();let{entity_id:t,sign:n}=e.detail;this.change(()=>this.signs={...this.signs,[t]:n})}onField(e,t){e.stopPropagation(),t(e.detail.value)}onShared(e){let t=e.target.value;this.change(()=>{this.sharedWith=t,t!==_v&&(this.groupId??=M())})}onOutput(e){this.onField(e,e=>this.change(()=>{this.outputEntity=typeof e==`string`?e:``,this.canStart=!0}))}onInput(e){this.onField(e,e=>this.change(()=>this.inputEntity=typeof e==`string`?e:``))}onPosition(e){e.stopPropagation(),this.change(()=>this.positionMap=e.detail.value??{})}onStateMap(e){e.stopPropagation(),this.change(()=>this.stateMap=e.detail.value??{})}get ready(){let e=this.answer;return e!==null&&!this.busy&&!this.stale&&!this.failed&&this.asked===this.name&&this.errors.length===0&&e.asks.length===0&&this.name.trim()!==``}stage(){let e=this.answer;if(!this.ready||e===null)return;let t=hp(this.draft,e);t===void 0?y(this,`ls-source-staged`,{id:this.sourceId,answer:e}):this.conflict=t}nameOfItem(e){let t=O(this.draft,e);if(t===void 0)return e;let n=this.draft.working[t][e]?.name,r=this.draft.stored[t][e]?.name;return ny(n)?n:ny(r)?r:e}noteText(e){let t=`admin.settings.note.${e}`,n=this.t(t);return n===t?void 0:n}renderKinds(){let{t:e}=this,t=this.kinds,n=this.focused!==null&&t[this.focused]!==void 0?t[this.focused]:this.kind!==null&&t.includes(this.kind)?this.kind:t[0];return g`<ls-card data-card="kind" .heading=${e(`admin.settings.source_kind`)} .level=${3}>
      <div class="ls-tiles" role="radiogroup" aria-label=${e(`admin.settings.source_kind`)}>
        ${t.map((t,r)=>g`<button
              type="button"
              class="ls-tile"
              role="radio"
              data-kind=${t}
              aria-checked=${this.kind===t?`true`:`false`}
              tabindex=${t===n?`0`:`-1`}
              @click=${()=>{this.focused=null,this.choose(t)}}
              @keydown=${e=>this.onTileKey(e,r)}
            >
              ${x(od(t))}
              <span>${e(`admin.field.choice.source_kind.${t}`)}</span>
            </button>`)}
      </div>
    </ls-card>`}renderShare(){let e=this.shareOptions;if(e.length===0)return _;let t=this.sharedWith??_v;return g`<label class="ls-field">
      <span class="ls-field-label">${this.t(`admin.settings.shares_input_with`)}</span>
      <select data-field="shared_with" @change=${this.onShared}>
        <option value=${_v} ?selected=${t===_v}>${this.t(`admin.settings.shares_none`)}</option>
        ${e.map(e=>g`<option value=${e.id} ?selected=${t===e.id}>${e.name}</option>`)}
      </select>
    </label>`}stuck(e){let t=this.sharedWith!==void 0&&this.sharedWith!==_v;return e.asks.some(n=>n===`position_map`&&e.position===null||n===`state_map`&&e.unmatched_states.length===0||n===`input_entity`&&!t||n===`output_entity`&&this.kind!==`generator`||n===`shared_with`&&e.shared_candidate===null)}renderShareQuestions(e){let{t,lang:n,hass:r}=this,i=e.position;return g`${this.sharedWith!==void 0&&this.sharedWith!==_v&&(e.asks.includes(`input_entity`)||this.inputEntity!==``)?g`<ls-admin-entity-picker
            .hass=${r}
            .filter=${{domains:gv}}
            .usedBy=${{}}
            .value=${this.inputEntity===``?null:this.inputEntity}
            .label=${t(`admin.settings.input_sensor`)}
            .error=${``}
            .t=${t}
            .lang=${n}
            @ls-field-change=${this.onInput}
          ></ls-admin-entity-picker>`:_}
    ${i===null?_:g`<ls-admin-state-map
              key="position_map"
              .label=${t(`admin.settings.position_map`)}
              .states=${i.states}
              .value=${this.positionMap??i.map}
              .choices=${i.members.map(e=>({value:e.id,label:e.name}))}
              .t=${t}
              .lang=${n}
              @ls-piece-update=${this.onPosition}
            ></ls-admin-state-map>
            ${e.asks.includes(`position_map`)?g`<div class="ls-actions">
                    <button
                      type="button"
                      data-action="use-map"
                      @click=${()=>this.change(()=>this.positionMap={...i.map})}
                    >
                      ${t(`admin.settings.use_map`)}
                    </button>
                  </div>`:_}`}`}renderStateQuestion(e){let{t,lang:n}=this;return e.unmatched_states.length===0?_:g`<ls-admin-state-map
      key="state_map"
      .label=${t(`admin.field.source.evidence:status.state_map`)}
      .states=${e.unmatched_states}
      .value=${this.stateMap}
      .choices=${this.ctx.status_values.map(e=>({value:e,label:t(`admin.field.choice.status_value.${e}`)}))}
      .t=${t}
      .lang=${n}
      @ls-piece-update=${this.onStateMap}
    ></ls-admin-state-map>`}renderGenerator(){let{t:e,lang:t,hass:n}=this;return g`<ls-card data-card="generator" .heading=${e(`admin.settings.topic.source.generator`)} .level=${3}>
      <div class="ls-body">
        <ls-admin-field
          data-field="can_start"
          control="toggle"
          .label=${e(`admin.settings.gate.generator`)}
          .help=${e(`admin.settings.generator_later`)}
          .value=${this.canStart}
          .t=${e}
          .lang=${t}
          @ls-field-change=${this.onCanStart}
        ></ls-admin-field>
        ${this.needsOutput?g`<ls-admin-entity-picker
                  .hass=${n}
                  .filter=${{domains:hv}}
                  .usedBy=${{}}
                  .value=${this.outputEntity===``?null:this.outputEntity}
                  .label=${e(`admin.field.source.generator.output_entity`)}
                  .error=${``}
                  .t=${e}
                  .lang=${t}
                  @ls-field-change=${e=>this.onOutput(e)}
                ></ls-admin-entity-picker>
                <ls-admin-field
                  data-field="may_start"
                  control="toggle"
                  .label=${e(`admin.field.source.generator.household_may_start`)}
                  .value=${this.mayStart}
                  .t=${e}
                  .lang=${t}
                  @ls-field-change=${this.onMayStart}
                ></ls-admin-field>`:_}
      </div>
    </ls-card>`}roleWord(e){let t=`admin.settings.role_short.${e}${this.kind===`generator`&&(e===`line_live`||e===`line_voltage`)?`_generator`:``}`,n=this.t(t);return n===t?e:n}renderSensors(e,t){let{t:n,lang:r,hass:i}=this,a=this.kind,o=e===null||t?[]:e.roles.filter(e=>this.sensors.includes(e.entity_id)),s=Object.fromEntries(o.map(e=>[e.entity_id,this.roleWord(e.role)])),c=Object.fromEntries(o.filter(e=>e.text!==``).map(e=>[e.entity_id,e.text])),l=o.filter(e=>e.role===`flow`||e.role===`battery_power`);return g`<ls-card data-card="sensors" .heading=${n(`admin.settings.topic.source.sensors`)} .level=${3}>
      <div class="ls-body">
        <ls-admin-field
          data-field="name"
          control="text"
          .label=${n(`admin.field.source.name`)}
          .value=${this.name}
          .t=${n}
          .lang=${r}
          @ls-field-change=${this.onName}
          @ls-field-blur=${this.onNameBlur}
        ></ls-admin-field>
        <ls-admin-entity-picker
          .hass=${i}
          .filter=${a===`solar`?{domains:[`sensor`]}:I(ey)}
          multiple
          .usedBy=${this.usedBy}
          .value=${this.sensors}
          .valueText=${c}
          .roleText=${s}
          .addLabel=${n(`admin.picker.add_sensor`)}
          .label=${n(`admin.field.source.sensors`)}
          .help=${n(`admin.settings.sensors_help`)}
          .error=${``}
          .t=${n}
          .lang=${r}
          @ls-field-change=${this.onPickSensors}
        ></ls-admin-entity-picker>
        ${(e===null||t)&&this.sensors.length>0&&!this.busy?g`<div class="ls-stale">
                ${t?g`<span role="note">${n(`admin.settings.roles_stale`)}</span>`:_}
                <button type="button" data-action="work-out" @click=${()=>void this.run()}>
                  ${n(`admin.settings.work_out_roles`)}
                </button>
              </div>`:_}
        ${l.length===0?_:g`<ls-admin-roles
                .roles=${l}
                .reversible=${l.map(e=>e.entity_id)}
                .hass=${i}
                .t=${n}
                .lang=${r}
                @ls-reverse=${this.onReverse}
              ></ls-admin-roles>`}
        ${e===null||t?_:this.renderStateQuestion(e)}
      </div>
    </ls-card>`}renderLimit(e,t){let{t:n,lang:r}=this;return g`<ls-card data-card="limit" .heading=${n(`admin.settings.topic.source.limit`)} .level=${3}>
      <div class="ls-body">
        <ls-admin-field
          data-field="breaker"
          control="number"
          step="any"
          unit="A"
          placeholder="—"
          .label=${n(`admin.settings.breaker_size`)}
          .help=${n(`admin.settings.breaker_help`)}
          .value=${this.breaker}
          .t=${n}
          .lang=${r}
          @ls-field-change=${this.onBreaker}
        ></ls-admin-field>
        ${this.renderShare()} ${e===null||t?_:this.renderShareQuestions(e)}
      </div>
    </ls-card>`}render(){if(this.ctx===void 0||this.draft===void 0)return _;let{t:e}=this,t=this.answer,n=this.kind,r=this.stale,i=[...t?.notes??[],...t?.warnings??[]].map(e=>this.noteText(e)).filter(e=>e!==void 0),a=n!==null&&!this.busy&&this.name.trim()===``;return g`${this.renderKinds()}
      ${n===null?_:g`<div class="ls-cards">
              ${this.renderSensors(t,r)} ${this.external?this.renderLimit(t,r):_}
              ${n===`generator`?this.renderGenerator():_}
            </div>`}
      <div class="ls-status">
        ${this.busy?g`<div class="ls-block" role="status">${e(`admin.settings.working`)}</div>`:_}
        ${this.errors.map(t=>g`<div class="ls-error" role="alert">
              ${D(e,t)}${this.errorSensor===null?_:g` <bdi>${this.errorSensor}</bdi>`}
            </div>`)}
        ${this.conflict===null?_:g`<div class="ls-error" role="alert">
                ${e(`admin.error.other_source_edited`,{name:P(this.nameOfItem(this.conflict))})}
              </div>`}
        ${this.failed||t!==null&&!r&&this.stuck(t)?g`<div class="ls-error" role="alert">${D(e,`infer_failed`)}</div>`:_}
        ${i.length===0?_:g`<div class="ls-notes">${i.map(e=>g`<p role="note">${e}</p>`)}</div>`}
      </div>
      <div class="ls-actions">
        <ls-button
          variant="filled"
          data-action="add-to-changes"
          .label=${e(`admin.settings.add_to_changes`)}
          ?disabled=${!this.ready}
          @click=${()=>this.stage()}
        ></ls-button>
        <ls-button
          variant="text"
          data-action="cancel"
          .label=${e(`admin.action.cancel`)}
          @click=${()=>y(this,`ls-cancel`,void 0)}
        ></ls-button>
      </div>
      ${a?g`<p class="ls-reason" data-reason role="note">${D(e,`name_required`)}</p>`:_}`}}),b(`ls-admin-source-remove-prompt`,class extends v{static{this.properties={open:{type:Boolean},sourceName:{type:String},tierNames:{attribute:!1},groupNames:{attribute:!1},dissolving:{attribute:!1},t:{attribute:!1},unchecked:{state:!0}}}static{this.styles=[...C,o`
      .ls-confirm {
        padding-block: 12px;
        padding-inline: 16px;
        border: 2px solid var(--ls-warning);
        border-radius: var(--ls-radius);
        background: var(--ls-surface);
      }
      .ls-confirm:focus {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
      button {
        min-block-size: 48px;
        min-inline-size: 48px;
      }
      label {
        display: flex;
        align-items: center;
        gap: 8px;
        min-block-size: 48px;
      }
      input[type="checkbox"] {
        inline-size: 24px;
        block-size: 24px;
      }
    `]}constructor(){super(),this.open=!1,this.sourceName=``,this.tierNames=[],this.groupNames=[],this.dissolving=[],this.t=e=>e,this.unchecked=new Set}updated(e){this.open&&e.has(`open`)&&this.renderRoot.querySelector(`[role=alertdialog]`)?.focus()}willUpdate(e){e.has(`open`)&&!this.open&&(this.unchecked=new Set)}keydown(e){e.key===`Escape`&&(e.stopPropagation(),y(this,`ls-cancel`,void 0))}toggle(e,t){let n=new Set(this.unchecked);t?n.delete(e):n.add(e),this.unchecked=n}confirm(){let e=this.dissolving.filter(({id:e})=>!this.unchecked.has(e)).map(({id:e})=>e);y(this,`ls-remove-plan`,{plan:{removeGroups:e}})}render(){if(!this.open)return _;let{t:e}=this;return g`<div
      class="ls-confirm"
      role="alertdialog"
      tabindex="-1"
      aria-labelledby="ls-source-remove-title"
      aria-describedby="ls-source-remove-body"
      @keydown=${this.keydown}
    >
      <div class="ls-row">
        ${x(`mdi:alert-circle-outline`)}
        <strong id="ls-source-remove-title" class="ls-grow"
          >${e(`admin.settings.remove_source_title`,{name:P(this.sourceName)})}</strong
        >
      </div>
      <div id="ls-source-remove-body" class="ls-text">
        ${this.tierNames.length===0?_:g`<p>${e(`admin.settings.used_by_tiers`,{names:sc(this.tierNames)})}</p>`}
        ${this.groupNames.length===0?_:g`<p>${e(`admin.settings.used_by_groups`,{names:sc(this.groupNames)})}</p>`}
      </div>
      ${this.dissolving.map(({id:t,name:n})=>g`<label>
            <input
              type="checkbox"
              data-group=${t}
              .checked=${!this.unchecked.has(t)}
              @change=${e=>this.toggle(t,e.target.checked)}
            />
            ${e(`admin.settings.remove_group_too`,{name:P(n)})}
          </label>`)}
      <div class="ls-row">
        <button type="button" class="ls-primary" @click=${this.confirm}>${e(`admin.settings.take_out_of_them`)}</button>
        <button type="button" @click=${()=>y(this,`ls-cancel`,void 0)}>${e(`admin.action.cancel`)}</button>
      </div>
    </div>`}});var iy=(e,t)=>{let n=e.working.tiers[t]?.level;return typeof n==`number`?n:2**53-1};b(`ls-admin-tier-list`,class extends v{static{this.properties={draft:{attribute:!1},t:{attribute:!1},narrow:{type:Boolean,reflect:!0},announcement:{state:!0},dragOrder:{state:!0}}}static{this.styles=[...C,o`
      li {
        position: relative;
        display: flex;
        align-items: center;
        gap: 0;
        border-block-end: 1px solid var(--ls-divider);
      }
      li:last-child {
        border-block-end: none;
      }
      li.ls-dragging {
        background: var(--ls-surface);
        outline: 2px solid var(--ls-accent);
      }
      .ls-controls {
        display: grid;
        grid-template-columns: repeat(2, 48px);
        grid-template-rows: repeat(2, 48px);
      }
      .ls-controls .ls-handle {
        grid-column: 1;
        grid-row: 1 / 3;
      }
      .ls-controls button[data-dir="up"] {
        grid-column: 2;
        grid-row: 1;
      }
      .ls-controls button[data-dir="down"] {
        grid-column: 2;
        grid-row: 2;
      }
      .ls-controls button,
      .ls-handle {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-block-size: 48px;
        min-inline-size: 48px;
      }
      .ls-controls button {
        border: 0;
        background: none;
        color: var(--ls-text-secondary);
        font: inherit;
        cursor: pointer;
      }
      .ls-handle {
        cursor: grab;
        touch-action: none;
        user-select: none;
        color: var(--ls-text-secondary);
      }
      .ls-body {
        flex: 1 1 0;
        min-inline-size: 0;
      }
      /*
       * Phone: handle, then the row (badge, text), with Move up / Move down stacked over the row's reserved end
       * space, before its chevron. The DOM order stays handle, Move up, Move down, row at both widths.
       */
      :host([narrow]) li {
        display: grid;
        grid-template-columns: auto minmax(0, 1fr);
        align-items: center;
      }
      :host([narrow]) .ls-controls {
        display: contents;
      }
      :host([narrow]) .ls-body {
        grid-column: 2;
        grid-row: 1 / 3;
      }
      :host([narrow]) .ls-controls button {
        justify-self: end;
        margin-inline-end: 24px;
        z-index: 1;
      }
      .ls-live {
        position: absolute;
        inline-size: 1px;
        block-size: 1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
      }
    `]}constructor(){super(),this.t=e=>e,this.announcement=``,this.narrow=!1}ids(){return Object.keys(this.draft.working.tiers).sort((e,t)=>iy(this.draft,e)-iy(this.draft,t))}nameOf(e){let t=this.draft.working.tiers[e]?.name;return typeof t==`string`&&t!==``?t:e}move(e,t){let n=cm(this.draft,e,t);if(n===this.draft)return;let r=Object.keys(n.working.tiers).filter(e=>!n.removed.has(e)).sort((e,t)=>iy(n,e)-iy(n,t)).indexOf(e);this.refocus={id:e,dir:t<0?`up`:`down`},this.announcement=this.t(`admin.settings.moved`,{name:this.nameOf(e),position:r+1}),y(this,`ls-draft-change`,{draft:n})}liveIds(){return this.ids().filter(e=>!this.draft.removed.has(e))}down(e,t){this.drag={id:e,from:this.liveIds()},this.dragOrder=this.drag.from,t.currentTarget.setPointerCapture?.(t.pointerId)}moveTo(e){if(this.drag===void 0)return;let{id:t,from:n}=this.drag,r=new Map([...this.renderRoot.querySelectorAll(`li[data-id]`)].map(e=>[e.dataset.id??``,e])),i=n.filter(e=>e!==t),a=i.filter(t=>{let n=r.get(t)?.getBoundingClientRect();return n!==void 0&&n.top+n.height/2<e.clientY}).length;this.dragOrder=[...i.slice(0,a),t,...i.slice(a)]}up(){if(this.drag===void 0)return;let{from:e}=this.drag,t=this.dragOrder??e;this.drag=void 0,this.dragOrder=void 0,t.every((t,n)=>t===e[n])||y(this,`ls-draft-change`,{draft:sm(this.draft,t)})}cancel(){this.drag=void 0,this.dragOrder=void 0}updated(e){if(this.refocus!==void 0&&e.has(`draft`)){let{id:e,dir:t}=this.refocus;this.refocus=void 0,this.renderRoot.querySelector(`button[data-id="${e}"][data-dir="${t}"]`)?.focus()}}render(){if(this.draft===void 0)return _;let{t:e}=this,t=this.liveIds();return g`<ul>
        ${pv([...this.dragOrder??t,...this.ids().filter(e=>this.draft.removed.has(e))],e=>e,n=>{let r=this.nameOf(n),i=this.draft.removed.has(n);return g`<li data-id=${n} class=${this.drag?.id===n?`ls-dragging`:``}>
              ${i?_:g`<div class="ls-controls">
                      <span
                        class="ls-handle"
                        data-handle=${n}
                        role="img"
                        aria-label=${e(`admin.settings.drag`)}
                        @pointerdown=${e=>this.down(n,e)}
                        @pointermove=${e=>this.moveTo(e)}
                        @pointerup=${()=>this.up()}
                        @pointercancel=${()=>this.cancel()}
                        >⋮⋮</span
                      >
                      <button
                        type="button"
                        data-id=${n}
                        data-dir="up"
                        aria-label=${e(`admin.settings.move_up`,{name:r})}
                        aria-disabled=${t.indexOf(n)===0?`true`:`false`}
                        @click=${()=>this.move(n,-1)}
                      >
                        ▲
                      </button>
                      <button
                        type="button"
                        data-id=${n}
                        data-dir="down"
                        aria-label=${e(`admin.settings.move_down`,{name:r})}
                        aria-disabled=${t.indexOf(n)===t.length-1?`true`:`false`}
                        @click=${()=>this.move(n,1)}
                      >
                        ▼
                      </button>
                    </div>`}
              <div class="ls-body"><slot name=${n}></slot></div>
            </li>`})}
      </ul>
      <div class="ls-live" role="status" aria-live="polite">${this.announcement}</div>`}});var ay=o`
  .ls-card {
    background: var(--ls-surface);
    border: 1px solid var(--ls-divider);
    border-radius: var(--ls-radius-card, 12px);
    padding-block: var(--ls-space-4);
    padding-inline: var(--ls-space-4);
    margin-block-end: var(--ls-space-4);
  }
  .ls-card > h3 {
    margin-block: 0 var(--ls-space-2);
    font-size: var(--ls-font-heading);
    font-weight: 500;
  }
  .ls-card > .ls-card-line {
    margin: 0;
    padding-block-end: var(--ls-space-2);
    color: var(--ls-text-secondary);
    font-size: var(--ls-font-body);
  }
  .ls-lrows {
    border-block-start: 1px solid var(--ls-divider);
  }
  .ls-card > h3 + .ls-lrows {
    border-block-start: none;
  }
  .ls-lrow {
    display: flex;
    align-items: center;
    gap: var(--ls-space-2);
    border-block-end: 1px solid var(--ls-divider);
  }
  .ls-lrow:last-child {
    border-block-end: none;
  }
  .ls-lrow-main {
    flex: 1 1 auto;
    display: flex;
    align-items: center;
    gap: var(--ls-space-3);
    min-inline-size: 0;
    min-block-size: 56px;
    padding-block: var(--ls-space-2);
    padding-inline: 0;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    text-align: start;
    cursor: pointer;
  }
  .ls-lrow-main:focus-visible {
    outline: 2px solid var(--ls-accent);
    outline-offset: 2px;
  }
  .ls-lrow-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: none;
    inline-size: 28px;
    block-size: 28px;
    box-sizing: border-box;
    border-radius: 50%;
    background: color-mix(in srgb, var(--ls-accent) 16%, transparent);
    color: var(--ls-accent);
    --mdc-icon-size: 18px;
  }
  .ls-lrow-icon.ls-off {
    background: var(--ls-divider);
    color: var(--ls-text-secondary);
  }
  .ls-lrow-icon.ls-err {
    background: color-mix(in srgb, var(--ls-error) 16%, transparent);
    color: var(--ls-error);
  }
  .ls-lvl {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: none;
    inline-size: 24px;
    block-size: 24px;
    box-sizing: border-box;
    border-radius: 50%;
    background: var(--ls-divider);
    color: var(--ls-text-secondary);
    font-size: 12px;
    font-weight: 600;
  }
  .ls-lrow-name.ls-bold {
    font-weight: 600;
  }
  .ls-lrow-text {
    flex: 1 1 auto;
    display: flex;
    flex-direction: column;
    min-inline-size: 0;
    overflow-wrap: anywhere;
  }
  .ls-lrow-name {
    font-weight: 500;
  }
  .ls-lrow-line {
    color: var(--ls-text-secondary);
    font-size: var(--ha-font-size-s, 12.5px);
  }
  .ls-lrow-pills {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: var(--ls-space-1);
    flex: none;
    max-inline-size: 40%;
  }
  .ls-lrow-chev {
    flex: none;
    color: var(--ls-text-secondary);
    --mdc-icon-size: 20px;
    font-size: 20px;
  }
  .ls-card > .ls-lrows + ls-button,
  .ls-card > .ls-lrows-flush + ls-button {
    margin-block-start: var(--ls-space-2);
  }
  .ls-card > .ls-lrows-flush {
    border: 0;
  }
  .ls-card-after {
    display: block;
    margin-block-end: var(--ls-space-4);
  }
  .ls-card-stack > ls-alert {
    display: block;
    margin-block-end: var(--ls-space-3);
  }
  .ls-lrow-chev:dir(rtl) {
    transform: scaleX(-1);
  }
  .ls-lrow.ls-removed .ls-lrow-text,
  .ls-lrow.ls-removed .ls-lrow-icon {
    opacity: 0.6;
  }
  .ls-lrow.ls-removed .ls-lrow-name {
    text-decoration: line-through;
  }
  .ls-lrow-static {
    flex: 1 1 auto;
    display: flex;
    align-items: center;
    gap: var(--ls-space-3);
    min-inline-size: 0;
    min-block-size: 56px;
    padding-block: var(--ls-space-2);
  }
  .ls-lrow [data-action="undo"] {
    min-block-size: 48px;
    min-inline-size: 48px;
    padding-inline: var(--ls-space-2);
    border: 0;
    background: none;
    color: var(--ls-accent);
    font: inherit;
    font-weight: 500;
    cursor: pointer;
  }
`;function oy(e,t,n){let{t:r,draft:i}=e,a=i.removed.has(t.id),o=Object.keys(e.errors[t.id]??{}).length,s=g`<span class="ls-lrow-pills">
    ${a?g`<ls-status-pill
            tone="neutral"
            icon="mdi:close-circle"
            .label=${r(`admin.row.will_be_removed`)}
          ></ls-status-pill>`:g`${n.has(t.id)?g`<ls-status-pill
                  tone="neutral"
                  icon="mdi:pencil"
                  .label=${r(`admin.row.changed`)}
                ></ls-status-pill>`:_}${o>0?g`<ls-status-pill
                  tone="error"
                  .label=${r(`admin.row.problems`,{count:o})}
                ></ls-status-pill>`:_}`}
  </span>`,c=g`${t.level===void 0?g`<span
          class="ls-lrow-icon ${t.iconOff===!0?`ls-off`:``} ${t.iconError===!0?`ls-err`:``}"
          >${x(t.icon)}</span
        >`:g`<span class="ls-lvl" data-level>${t.level}</span>`}
    <span class="ls-lrow-text">
      <span class="ls-lrow-name ${t.level===void 0?``:`ls-bold`}"><bdi>${t.name}</bdi></span>
      <span class="ls-lrow-line" data-tone=${t.live?.tone??_}><bdi>${t.line}</bdi></span>
    </span>
    ${s}`;return a?g`<div class="ls-lrow ls-removed" data-row=${t.id}>
      <span class="ls-lrow-static">${c}</span>
      ${t.id in i.removalSets?g`<button type="button" data-action="undo" @click=${()=>e.onUndo(t.id)}>
              ${r(`admin.row.undo`)}
            </button>`:_}
    </div>`:g`<div class="ls-lrow" data-row=${t.id}>
    <button
      type="button"
      class="ls-lrow-main"
      @click=${e=>y(e.currentTarget,`ls-open-item`,{id:t.id})}
    >
      ${c}<span class="ls-lrow-chev" aria-hidden="true">${x(`mdi:chevron-right`)}</span>
    </button>
  </div>`}var sy=e=>typeof e?.level==`number`?e.level:0,cy=e=>typeof e?.order==`number`?e.order:0,$=e=>typeof e==`string`?e:``;b(`ls-admin-settings`,class extends v{static{this.properties={hass:{attribute:!1},entryId:{attribute:!1},draft:{attribute:!1},ctx:{attribute:!1},errors:{attribute:!1},errorLimits:{attribute:!1},narrow:{type:Boolean},section:{type:String},item:{type:String},overview:{attribute:!1},now:{attribute:!1},resetKey:{attribute:!1},t:{attribute:!1},lang:{attribute:!1},openRows:{state:!0},promptTier:{state:!0},promptSource:{state:!0},suggestions:{state:!0},resetNotices:{state:!0},failedRows:{state:!0},adding:{type:Boolean}}}static{this.styles=[...C,ay,o`
      .ls-lgroup + .ls-lgroup {
        margin-block-start: var(--ls-space-3);
      }
      .ls-lhead {
        display: flex;
        align-items: center;
        gap: var(--ls-space-3);
        margin: 0;
        padding-block: var(--ls-space-2);
        border-block-end: 1px solid var(--ls-divider);
        font-size: var(--ls-font-body);
        font-weight: 400;
      }
      .ls-lgroup .ls-lrow {
        padding-inline-start: calc(32px + var(--ls-space-3));
      }
      .ls-tier-rows {
        display: block;
      }
      /* Phone: the row keeps room at its end for the move buttons, and its chevron moves to the very end. */
      ls-admin-tier-list[narrow] .ls-lrow-main {
        position: relative;
        padding-inline-end: calc(48px + 24px);
      }
      ls-admin-tier-list[narrow] .ls-lrow-chev {
        position: absolute;
        inset-inline-end: 0;
        inset-block-start: 50%;
        translate: 0 -50%;
      }
      .ls-notice {
        margin-block: 4px;
        color: var(--ls-warning);
        font-weight: 600;
      }
    `]}constructor(){super(),this.pending=new Set,this.requested=new Map,this.announceGone=!1,this.nameOf=e=>this.hass===void 0?e:ms(this.hass,e),this.errors={},this.errorLimits={},this.narrow=!1,this.section=void 0,this.item=void 0,this.overview=void 0,this.now=0,this.t=e=>e,this.lang=`en`,this.openRows=new Set,this.suggestions={},this.resetNotices=new Set,this.failedRows=new Set,this.adding=!1}commit(e){this.draft=e,y(this,`ls-draft-change`,{draft:e})}withValue(e,t,n){let{working:r}=this.draft,i=e===`options`?`options`:e in r.tiers?`tiers`:e in r.loads?`loads`:e in r.sources?`sources`:e in r.input_groups?`input_groups`:void 0;if(i===void 0)return;if(i===`options`)return{...this.draft,working:{...r,options:j(r.options,t,n)}};let a=r[i];return{...this.draft,working:{...r,[i]:{...a,[e]:j(a[e],t,n)}}}}onItemChange(e){e.stopPropagation();let{id:t,key:n,value:r}=e.detail,i=this.withValue(t,n,r);i!==void 0&&(this.commit(i),n===`entity_id`&&t in i.working.loads&&(this.setFailed(t,!1),typeof r==`string`&&r!==``?this.pickTarget(t,r):this.requested.delete(t)))}onFocusOut(e){let t=e.composedPath(),n=t.map(e=>e instanceof HTMLElement&&e.localName===`ls-admin-field`?e.label:void 0),r=n.includes(this.t(`admin.field.load.name`)),i=n.includes(this.t(`admin.field.input_group.name`));if(!r&&!i)return;let a=t.find(e=>e instanceof HTMLElement&&e.dataset.row!==void 0)?.dataset.row??``,o=this.draft.working.loads[a];if(o!==void 0&&r){if(!k(o.name)||k(o.entity_id))return;let e=this.withValue(a,`name`,this.nameOf($(o.entity_id)));e!==void 0&&this.commit(e);return}let s=this.draft.working.input_groups[a];if(s===void 0||!i||!k(s.name)||!Array.isArray(s.members)||s.members.length===0)return;let c=s.members.map(e=>$(this.draft.working.sources[String(e)]?.name)).filter(e=>e!==``);if(c.length===0)return;let l=this.withValue(a,`name`,c.join(` / `));l!==void 0&&this.commit(l)}stagedEntities(e){let{working:t,stored:n,added:r,removed:i}=this.draft;return Object.entries(t.loads).filter(([t,a])=>t!==e&&!i.has(t)&&(t in r||!mo(a,n.loads[t]))).map(([,e])=>$(e.entity_id)).filter(e=>e!==``)}async ask(e,t){let n=this.draft.working.loads[e],r={entity_id:t,staged_entities:this.stagedEntities(e)};typeof n?.tier_id==`string`&&(r.tier_id=n.tier_id),e in this.draft.added||(r.load_id=e),this.requested.set(e,t);try{let n=await da(this.hass,this.entryId,r);return this.draft.working.loads[e]?.entity_id===t&&this.requested.get(e)===t?n:void 0}catch{this.requested.get(e)===t&&this.setFailed(e,!0)}}setFailed(e,t){if(this.failedRows.has(e)===t)return;let n=new Set(this.failedRows);t?n.add(e):n.delete(e),this.failedRows=n}async fetchKinds(e,t){let n=await this.ask(e,t);n!==void 0&&(this.suggestions={...this.suggestions,[e]:n})}async pickTarget(e,t){let n=await this.ask(e,t);if(n===void 0||!(e in this.draft.working.loads))return;let{draft:r,actionReset:i}=om(this.draft,e,n,{isNew:e in this.draft.added});this.suggestions={...this.suggestions,[e]:n};let a=new Set(this.resetNotices);i?a.add(e):a.delete(e),this.resetNotices=a,this.commit(r)}onItemPending(e){e.stopPropagation();let{id:t,key:n,pending:r}=e.detail;r?this.pending.add(`${t}:${n}`):this.pending.delete(`${t}:${n}`),y(this,`ls-item-pending`,{id:t,key:n,pending:r})}clearPending(e){for(let t of[...this.pending]){let n=t.indexOf(`:`),r=t.slice(0,n);(e===`all`||e.includes(r))&&(this.pending.delete(t),y(this,`ls-item-pending`,{id:r,key:t.slice(n+1),pending:!1}))}}close(e){this.clearPending(e);let t=new Set(this.openRows);for(let n of e)t.delete(n);this.openRows=t}willUpdate(e){e.has(`item`)&&typeof e.get(`item`)==`string`&&this.clearPending([e.get(`item`)]),e.has(`resetKey`)&&e.get(`resetKey`)!==void 0&&(this.clearPending(`all`),this.suggestions={},this.requested.clear(),this.resetNotices=new Set,this.failedRows=new Set)}focusRow(e){this.updateComplete.then(()=>this.renderRoot.querySelector(`[data-row="${e}"] [data-action="undo"], [data-row="${e}"] .ls-lrow-main`)?.focus())}updated(e){e.get(`adding`)===!0&&!this.adding&&this.updateComplete.then(()=>this.renderRoot.querySelector(`[data-action=add-source]`)?.focus());let t=this.shownItem();if(t===void 0)return;let n=$(this.draft.working.loads[t]?.entity_id);n!==``&&this.requested.get(t)!==n&&this.fetchKinds(t,n)}shownItem(){let e=this.item;if(e===void 0||this.draft===void 0||this.draft.removed.has(e))return;let{working:t}=this.draft;return(this.section===`sources`?e in t.sources||e in t.input_groups:this.section===`tiers`?e in t.tiers:this.section===`loads`&&e in t.loads)?e:void 0}typeOf(e){let{working:t}=this.draft;return e in t.tiers?`tier`:e in t.loads?`load`:e in t.input_groups?`input_group`:`source`}removeItem(e){this.announceGone=!0,this.onRemove(e)}revertItem(e){this.onRevert(e)}toggle(e){if(this.openRows.has(e))return this.close([e]);this.openRows=new Set(this.openRows).add(e)}removeById(e,t){let n=dm(this.draft,e,t);this.close([e,...n.removalSets[e]?.removed??[]]),this.commit(n),this.announceGone&&(this.announceGone=!1,y(this,`ls-item-gone`,{id:e}))}onRemove(e){if(e in this.draft.working.tiers&&lm(this.draft,e).length>0)this.promptTier=e;else{if(e in this.draft.working.sources&&!(e in this.draft.added)){let{tiers:t,groups:n}=im(this.draft,e);if(t.length+n.length>0){this.promptSource=e;return}}this.removeById(e),this.focusRow(e)}}onPlan(e){e.stopPropagation();let t=this.promptTier??this.promptSource;this.promptTier=void 0,this.promptSource=void 0,t!==void 0&&(this.removeById(t,e.detail.plan),this.focusRow(t))}onRevert(e){this.close([e]),this.commit(pm(this.draft,e)),this.focusRow(e)}onSourceStaged(e){e.stopPropagation();let{id:t,answer:n}=e.detail;hp(this.draft,n)===void 0&&(this.commit(gp(this.draft,t,n)),y(this,`ls-open-item`,{id:t,created:!0}))}onDraftEdit(e){e.stopPropagation(),this.commit(e.detail.draft)}addGroupRow(){let e=M();this.commit(_p(this.draft,e,{name:``,members:[]})),y(this,`ls-open-item`,{id:e,created:!0})}rowHost(){return{hass:this.hass,entryId:this.entryId,draft:this.draft,ctx:this.ctx,errors:this.errors,resetKey:this.resetKey,t:this.t,lang:this.lang,openRows:this.openRows,suggestions:this.suggestions,overview:this.overview,now:this.now,toggle:e=>this.toggle(e)}}onUndo(e){this.commit(fm(this.draft,e))}add(e){if(e===`tier`){let[e,t]=fp(this.draft,this.ctx);this.commit(e),y(this,`ls-open-item`,{id:t,created:!0});return}let t=this.tierIds().find(e=>!this.draft.removed.has(e));if(t===void 0)return;let[n,r]=pp(this.draft,t);this.commit(n),y(this,`ls-open-item`,{id:r,created:!0})}onAddLoad(e){e.stopPropagation();let[t,n]=pp(this.draft,e.detail.tierId);this.commit(t),y(this,`ls-open-item`,{id:n,created:!0})}async reveal(e){if(await this.updateComplete,e===`options`){await this.renderRoot.querySelector(`[data-row="options"] ls-admin-item-editor`)?.focusFirst();return}let t=this.renderRoot.querySelector(`[data-row="${e}"] .ls-lrow-main`);t?.scrollIntoView?.({block:`center`}),t?.focus()}async showFirstProblem(){let e=[...this.renderRoot.querySelectorAll(`[data-row]`)].find(e=>Object.keys(this.errors[e.dataset.row??``]??{}).length>0)?.dataset.row;e!==void 0&&await this.reveal(e)}async openRow(e,t=`field`){await this.updateComplete;let n=this.shownItem();if(n!==void 0){if(n!==e)return!1;let r=this.renderRoot.querySelector(`ls-admin-item-editor`);return typeof t==`object`?(await r?.focusField(t.key)??!1)||await r?.focusFirst():t===`field`&&await r?.focusFirst(),!0}return[...this.renderRoot.querySelectorAll(`[data-row]`)].some(t=>t.dataset.row===e)?(await this.reveal(e),!0):!1}addedIds(e){return Object.keys(this.draft.working[e]).filter(e=>e in this.draft.added)}tierIds(){return Object.keys(this.draft.working.tiers).sort((e,t)=>sy(this.draft.working.tiers[e])-sy(this.draft.working.tiers[t]))}renderTierPrompt(){let e=this.promptTier;if(e===void 0)return _;let{draft:t,t:n}=this;return g`<ls-admin-remove-prompt
      open
      .tierName=${z(`tier`,t.working.tiers[e]??{},n)}
      .loadNames=${lm(t,e).map(e=>z(`load`,t.working.loads[e]??{},n))}
      .targets=${this.tierIds().filter(n=>n!==e&&!t.removed.has(n)).map(e=>({id:e,label:z(`tier`,t.working.tiers[e]??{},n)}))}
      .t=${n}
    ></ls-admin-remove-prompt>`}renderItemPage(e){let{t}=this,n=this.typeOf(e),r=this.rowHost(),i=this.draft.working[n===`source`?`sources`:n===`input_group`?`input_groups`:n===`tier`?`tiers`:`loads`][e];return g`<div class="ls-item-page" data-row=${e}>
      ${this.resetNotices.has(e)?g`<div class="ls-notice" role="status">${t(`admin.settings.action_reset`)}</div>`:_}
      ${this.failedRows.has(e)?g`<div class="ls-notice" role="status">${t(`admin.settings.suggest_failed`)}</div>`:_}
      ${this.promptSource===e?this.renderSourcePrompt():_}
      ${this.promptTier===e?this.renderTierPrompt():_}
      <ls-admin-item-editor
        .fields=${id(r,n,e,i)}
        .env=${rd(r,e,i)}
        .errors=${this.errors[e]??{}}
        .errorLimits=${this.errorLimits[e]??{}}
        .resetKey=${this.resetKey}
        @ls-add-load=${e=>this.onAddLoad(e)}
      ></ls-admin-item-editor>
    </div>`}renderSourcePrompt(){let e=this.promptSource;if(e===void 0)return _;let{draft:t}=this,n=(e,n)=>$(t.working[e][n]?.name)||n,{tiers:r,groups:i,dissolving:a}=im(t,e);return g`<ls-admin-source-remove-prompt
      open
      .sourceName=${$(t.working.sources[e]?.name)||e}
      .tierNames=${r.map(e=>n(`tiers`,e))}
      .groupNames=${i.map(e=>n(`input_groups`,e))}
      .dissolving=${a.map(e=>({id:e,name:n(`input_groups`,e)}))}
      .t=${this.t}
    ></ls-admin-source-remove-prompt>`}render(){if(this.draft===void 0||this.ctx===void 0)return _;let{t:e,draft:t}=this,n=cs(t,(e,t)=>m1(e,t,this.ctx),this.nameOf),r=new Set(n.items.map(e=>e.id));n.options!==void 0&&r.add(`options`);let i=this.shownItem();return g`<div
      @ls-item-change=${this.onItemChange}
      @ls-item-pending=${this.onItemPending}
      @ls-draft-edit=${this.onDraftEdit}
      @ls-remove-plan=${this.onPlan}
      @ls-cancel=${e=>{e.stopPropagation();let t=this.promptTier??this.promptSource;this.promptTier=void 0,this.promptSource=void 0,this.announceGone=!1,t!==void 0&&(this.shownItem()===t?y(this,`ls-item-prompt-cancel`,{id:t}):this.focusRow(t))}}
      @ls-draft-change=${e=>this.draft=e.detail.draft}
      @focusout=${this.onFocusOut}
    >
      ${this.adding&&this.section===`sources`?this.renderSourceAdd():i===void 0?this.renderSectionPage(r):this.renderItemPage(i)}
    </div>`}sourceIds(){let e=Object.keys(this.draft.working.sources),t=(this.overview?.sources??[]).map(e=>e.id).filter(t=>e.includes(t)),n=e.filter(e=>!t.includes(e));return[...t,...n.filter(e=>!(e in this.draft.added)),...n.filter(e=>e in this.draft.added)]}sourceRow(e){let{t,lang:n,overview:r,draft:i}=this,a=i.working.sources[e],o=r===void 0||e in i.added?void 0:sd(r,e,t,n),s={id:e,type:`source`,icon:od($(a.kind)),iconOff:o?.tone!==`ok`,name:z(`source`,a,t),line:o===void 0?pd(a,t):`${pd(a,t)} · ${o.text}`};return o!==void 0&&(s.live=o),s}groupRow(e){let t=this.draft.working.input_groups[e];return{id:e,type:`input_group`,icon:`mdi:swap-horizontal`,name:z(`input_group`,t,this.t),line:ef(t,this.draft,this.t)}}listHost(){return{t:this.t,lang:this.lang,draft:this.draft,errors:this.errors,onUndo:e=>this.onUndo(e)}}renderSourceAdd(){return ar(this.entryId,g`<ls-admin-source-add
        .hass=${this.hass}
        .entryId=${this.entryId}
        .draft=${this.draft}
        .ctx=${this.ctx}
        .t=${this.t}
        .lang=${this.lang}
        @ls-source-staged=${this.onSourceStaged}
        @ls-cancel=${e=>{e.stopPropagation(),y(this,`ls-add-cancel`,void 0)}}
      ></ls-admin-source-add>`)}renderSourcesPage(e){let{t,draft:n}=this,r=this.sourceIds(),i=this.listHost(),a=r.filter(e=>!n.removed.has(e)&&Object.keys(this.errors[e]??{}).length>0).map(e=>{let r=Object.values(this.errors[e]??{})[0]??``,i=z(`source`,n.working.sources[e],t);return g`<ls-alert
          tone="error"
          .heading=${t(`admin.sources.problem`,{name:i})}
          .text=${D(t,r)}
        ></ls-alert>`}),o=(e,t,n,r)=>g`<ls-button variant=${e} data-action=${t} .label=${n} @click=${r}></ls-button>`,s=o(`filled`,`add-source`,t(`admin.settings.add_source`),()=>y(this,`ls-add-source`,void 0));return r.length===0?g`<section class="ls-card" data-section="sources">
        <ls-empty-state
          icon="mdi:flash"
          actionVariant="filled"
          .heading=${t(`admin.sources.empty.title`)}
          .text=${t(`admin.sources.empty.text`)}
          .actionLabel=${t(`admin.settings.add_source`)}
          @ls-empty-action=${()=>y(this,`ls-add-source`,void 0)}
        ></ls-empty-state>
      </section>`:g`
      <div class="ls-card-stack">${a}</div>
      <section class="ls-card" data-section="sources">
        <h3>${t(`admin.sources.title`)}</h3>
        <div class="ls-lrows">
          ${pv(r,e=>e,t=>oy(i,this.sourceRow(t),e))}
        </div>
        ${this.narrow?_:s}
      </section>
      ${this.narrow?g`<div class="ls-card-after">${s}</div>`:_}
      <section class="ls-card" data-section="input_groups">
        <h3>${t(`admin.settings.section.input_groups`)}</h3>
        <p class="ls-card-line">${t(`admin.sources.groups_line`)}</p>
        <div class="ls-lrows">
          ${pv(Object.keys(n.working.input_groups),e=>e,t=>oy(i,this.groupRow(t),e))}
        </div>
        ${o(`outlined`,`add-group`,t(`admin.settings.add_group`),()=>this.addGroupRow())}
      </section>
    `}renderSectionPage(e){switch(this.section){case`sources`:return this.renderSourcesPage(e);case`tiers`:return this.renderTiersPage(e);case`loads`:return this.renderLoadsPage(e);case`options`:return this.renderOptionsPage();default:return _}}renderOptionsPage(){let e=this.rowHost(),t=this.draft.working.options;return g`<section class="ls-section" data-section="options">
      <div data-row="options">
        <ls-admin-item-editor
          .fields=${id(e,`options`,`options`,t)}
          .env=${rd(e,`options`,t)}
          .errors=${this.errors.options??{}}
          .errorLimits=${this.errorLimits.options??{}}
          .resetKey=${this.resetKey}
        ></ls-admin-item-editor>
      </div>
    </section>`}addButton(e,t,n,r=!1){return g`<ls-button
      variant="filled"
      data-action=${e}
      ?disabled=${r}
      .label=${t}
      @click=${n}
    ></ls-button>`}tierRow(e){let t=this.draft.working.tiers[e];return{id:e,type:`tier`,icon:``,level:sy(t),name:z(`tier`,t,this.t),line:_d(t,this.draft,this.ctx,this.t,this.lang)}}renderTiersPage(e){let{t,draft:n}=this,r=this.tierIds();if(r.length===0)return g`<section class="ls-card" data-section="tiers">
        <ls-empty-state
          icon="mdi:format-list-numbered"
          actionVariant="filled"
          .heading=${t(`admin.tiers.empty.title`)}
          .text=${t(`admin.tiers.empty.text`)}
          .actionLabel=${t(`admin.tiers.add`)}
          @ls-empty-action=${()=>this.add(`tier`)}
        ></ls-empty-state>
      </section>`;let i=this.listHost(),a=this.addButton(`add-tier`,t(`admin.tiers.add`),()=>this.add(`tier`));return g`
      <section class="ls-card" data-section="tiers">
        <ls-admin-tier-list class="ls-tier-rows ls-lrows-flush" ?narrow=${this.narrow} .draft=${n} .t=${t}>
          ${pv(r,e=>e,t=>g`<div slot=${t}>${oy(i,this.tierRow(t),e)}</div>`)}
        </ls-admin-tier-list>
        ${this.narrow?_:a}
      </section>
      ${this.narrow?g`<div class="ls-card-after">${a}</div>`:_}
    `}loadRow(e){let{t,lang:n,overview:r,draft:i}=this,a=i.working.loads[e],o=r===void 0||e in i.added?void 0:ld(r,e,this.now,t,n),s=$(a.entity_id),c={id:e,type:`load`,icon:`mdi:power-plug`,iconOff:o===void 0,iconError:o?.tone===`error`,name:z(`load`,a,t),line:[o?.text,s===``&&o!==void 0?void 0:s||t(`admin.row.no_device`)].filter(e=>e!==void 0).join(` · `)};return o!==void 0&&(c.live=o),c}renderLoadsPage(e){let{t,draft:n}=this,{loads:r,tiers:i}=n.working,a=new Map;for(let e of Object.keys(r)){let t=$(r[e]?.tier_id);a.set(t,[...a.get(t)??[],e])}let o=this.tierIds().some(e=>!n.removed.has(e)),s=()=>this.add(`load`);if(a.size===0)return g`<section class="ls-card" data-section="loads">
        ${o?g`<ls-empty-state
                icon="mdi:power-plug"
                actionVariant="filled"
                .heading=${t(`admin.loads.empty.title`)}
                .text=${t(`admin.loads.empty.text`)}
                .actionLabel=${t(`admin.settings.add_load`)}
                @ls-empty-action=${s}
              ></ls-empty-state>`:g`<ls-empty-state
                icon="mdi:power-plug"
                actionVariant="filled"
                .heading=${t(`admin.loads.no_tier.title`)}
                .text=${t(`admin.loads.no_tier.text`)}
                .actionLabel=${t(`admin.loads.go_tiers`)}
                @ls-empty-action=${()=>y(this,`ls-navigate`,{section:`tiers`})}
              ></ls-empty-state>`}
      </section>`;let c=[...this.tierIds().filter(e=>a.has(e)),...[...a.keys()].filter(e=>!(e in i))],l=this.listHost(),u=this.addButton(`add-load`,t(`admin.settings.add_load`),s,!o);return g`
      <section class="ls-card" data-section="loads">
        <div class="ls-lrows-flush">
          ${pv(c,e=>e,n=>{let o=n in i,s=[...a.get(n)??[]].sort((e,t)=>cy(r[e])-cy(r[t]));return g`<div class="ls-lgroup">
                <h4 class="ls-lhead">
                  ${o?g`<span class="ls-lvl" data-level>${sy(i[n])}</span>`:_}
                  <bdi>${o?z(`tier`,i[n]??{},t):t(`admin.load.tier_missing`)}</bdi>
                </h4>
                ${s.map(t=>oy(l,this.loadRow(t),e))}
              </div>`})}
        </div>
        ${this.narrow?_:u}
      </section>
      ${this.narrow?g`<div class="ls-card-after">${u}</div>`:_}
    `}});var ly=1e3,uy=5e3,dy=5e3,fy={items:[]},py=e=>`load_shedder.admin.draft.${e}`,my=e=>Object.values(e).some(e=>Object.keys(e).length>0),hy=class{get storedErrors(){return this.baseErrors}constructor(e,t){this.host=e,this.deps=t,this.errors={},this.errorLimits={},this.earlierErrors=!1,this.storedChecked=!1,this.pending=new Set,this.validating=!1,this.saving=!1,this.notice=`none`,this.conflictNames=[],this.entryState=null,this.confirmRemovals=[],this.generation=0,this.entryId=``,this.baseErrors={},this.baseLimits={},this.conflicted=!1,this.refetching=!1,this.silentFetching=!1,this.seq=0,this.epoch=0,this.session=0}get ctx(){return this.latestContext??this.config?.context}get count(){let e=this.draft;if(e===void 0)return 0;let t=this.changesOf(e);return t.items.length+(t.options===void 0?0:1)}get dirty(){return this.count>0}get busy(){return this.saving||this.refetching}get reloading(){return this.refetching}get inConflict(){return this.conflicted}get canSave(){return this.dirty&&!my(this.errors)&&this.pending.size===0&&!this.conflicted&&!this.busy}async open(e){await this.start(e,!0)}async start(e,t){e!==this.entryId&&(this.config=void 0,this.draft=void 0,this.latestContext=void 0,this.setErrors({}),this.setBase({}),this.earlierErrors=!1,this.storedChecked=!1,this.pending=new Set,this.entryState=null),this.entryId=e,this.session++,this.stopTimers(),this.invalidate(),this.conflicted=!1,this.saving=!1,this.refetching=!1,this.offered=void 0,this.confirmRemovals=[],this.notice=`none`,await this.load(this.session,t)}close(){this.session++,this.stopTimers(),this.invalidate(),this.saving=!1,this.refetching=!1}async load(e,t){let n;try{n=await na(this.deps.hass(),this.entryId)}catch(n){if(e!==this.session)return;let r=eo(n)===`not_found`;if(!r&&t)throw n;this.notice=r?`not_loaded`:`load_failed`,this.host.requestUpdate(),this.retry=this.deps.setTimeout(()=>void this.load(e,!1),r?ly:dy);return}e===this.session&&(this.adopt(n),this.offerRestore(n),this.host.requestUpdate(),await this.validateEarlier())}offerRestore(e){let t=py(this.entryId),n=null;try{n=this.deps.storage.getItem(t)}catch{return}let r=gm(e,n);r===null?n!==null&&this.forgetStored():`draft`in r?(this.offered=r.draft,this.notice=`restore`):(this.forgetStored(),this.notice=`restore_stale`)}adopt(e){let t=this.config?.revision===e.revision&&(this.notice===`restore`||this.notice===`save_failed`)?this.notice:`none`;t!==`restore`&&(this.offered=void 0),this.config=e,this.latestContext=void 0,this.replaceDraft(po(e)),this.setErrors({}),this.setBase({}),this.earlierErrors=!1,this.storedChecked=!1,this.conflicted=!1,this.conflictNames=[],this.entryState=null,this.notice=t}setErrors(e,t={}){this.errors=e,this.errorLimits=t}setBase(e,t={}){this.baseErrors=e,this.baseLimits=t}useBase(){this.setErrors(this.baseErrors,this.baseLimits)}replaceDraft(e){this.draft=e,this.generation++,this.pending.clear()}async validateEarlier(){let e=this.epoch,t=this.session,n=this.config;try{let r=await ra(this.deps.hass(),this.entryId,fy);if(t!==this.session)return;if(e!==this.epoch){n===this.config&&!this.busy&&await this.validateEarlier();return}this.storedChecked=!0,this.setBase(r.errors,r.error_limits),this.earlierErrors=my(r.errors),this.latestContext=r.context,this.clearNotLoaded(),this.count===0&&this.useBase()}catch(n){if(e!==this.epoch||t!==this.session)return;eo(n)===`not_found`&&(this.notice=`not_loaded`)}this.host.requestUpdate()}update(e){this.busy||(this.draft=e,this.notice===`restore`&&(this.offered=void 0,this.notice=`none`),this.persist(e),this.scheduleValidate(),this.host.requestUpdate(),this.conflicted&&this.count===0&&this.reload())}scheduleValidate(){this.cancelDebounce(),this.count===0?(this.seq++,this.validating=!1,this.useBase()):this.debounce=this.deps.setTimeout(()=>void this.runValidate(),500)}async runValidate(){this.debounce=void 0;let e=this.draft;if(e===void 0)return;let t=this.changesOf(e);if(t.items.length===0&&t.options===void 0){this.validating=!1,this.useBase(),this.host.requestUpdate();return}let n=++this.seq,r=this.session;this.validating=!0,this.host.requestUpdate();try{let e=await ra(this.deps.hass(),this.entryId,t);if(n!==this.seq||r!==this.session)return;this.setErrors(e.errors,e.error_limits),this.latestContext=e.context,this.clearNotLoaded()}catch(e){if(n!==this.seq||r!==this.session)return;eo(e)===`not_found`&&(this.notice=`not_loaded`)}this.validating=!1,this.host.requestUpdate()}clearNotLoaded(){this.notice===`not_loaded`&&(this.notice=`none`)}invalidate(){this.seq++,this.epoch++,this.validating=!1,this.cancelDebounce()}cancelDebounce(){this.debounce!==void 0&&this.deps.clearTimeout(this.debounce),this.debounce=void 0}stopTimers(){this.retry!==void 0&&this.deps.clearTimeout(this.retry),this.retry=void 0}setPending(e,t){t?this.pending.add(e):this.pending.delete(e),this.host.requestUpdate()}changesOf(e){let t=this.ctx;return cs(e,(n,r)=>m1(n,r,t??e.stored.context),e=>ms(this.deps.hass(),e))}persist(e){try{this.count>0?this.deps.storage.setItem(py(this.entryId),hm(e)):this.deps.storage.removeItem(py(this.entryId))}catch{}}forgetStored(){try{this.deps.storage.removeItem(py(this.entryId))}catch{}}namesOf(e,t){let n=[];for(let r of t.items){if(r.op===`add`){n.push(String(r.data.name??r.id));continue}let t=O(e,r.id)??fo.find(([,t])=>r.id in e.stored[t])?.[1],i=t===void 0?void 0:e.working[t][r.id],a=t===void 0?void 0:e.stored[t][r.id],o=r.op===`remove`?a?.name:i?.name;n.push(typeof o==`string`&&o!==``?o:r.id)}return n}requestSave(){let e=this.draft;if(e===void 0||!this.canSave)return;let t=this.changesOf(e).items.filter(e=>e.op===`remove`);t.length===0?this.save():(this.confirmRemovals=this.namesOf(e,{items:t}),this.host.requestUpdate())}cancelRemovals(){this.confirmRemovals=[],this.host.requestUpdate()}async save(){let e=this.draft,t=this.config;if(e===void 0||t===void 0||!this.canSave)return;this.confirmRemovals=[];let n=this.changesOf(e);this.invalidate(),this.saving=!0,this.host.requestUpdate();let r=this.session;try{let e=await ia(this.deps.hass(),this.entryId,n,t.revision);if(r!==this.session)return;if(this.saving=!1,e.saved){this.forgetStored(),this.draft=void 0,this.generation++,this.pending.clear(),this.notice=`none`,this.refetching=!0,this.host.requestUpdate(),await this.refetch(r,0);return}this.setErrors(e.errors,e.error_limits)}catch(t){if(r!==this.session)return;this.saving=!1;let i=eo(t);i===`conflict`?(this.conflicted=!0,this.conflictNames=this.namesOf(e,n),this.notice=`conflict`):this.notice=i===`not_found`?`not_loaded`:`save_failed`}this.host.requestUpdate()}async refetch(e,t){try{let t=await na(this.deps.hass(),this.entryId);if(e!==this.session)return;this.refetching=!1,this.adopt(t),this.host.requestUpdate(),await this.validateEarlier();return}catch{if(e!==this.session)return}if(t<1e4)this.retry=this.deps.setTimeout(()=>void this.refetch(e,t+ly),ly);else{if(this.notice!==`not_back`){this.notice=`not_back`,this.host.requestUpdate();let t=await _a(this.deps.hass(),this.entryId);if(e!==this.session)return;this.entryState=t,this.host.requestUpdate()}this.retry=this.deps.setTimeout(()=>void this.refetch(e,t),uy)}}keepEditing(){this.notice===`conflict`&&(this.notice=`none`),this.host.requestUpdate()}async reload(){this.forgetStored(),this.draft=void 0,await this.start(this.entryId,!1)}discardAll(){this.draft!==void 0&&(this.conflicted?this.reload():(this.invalidate(),this.forgetStored(),this.offered=void 0,this.confirmRemovals=[],this.replaceDraft(mm(this.draft)),this.useBase(),this.notice!==`not_back`&&(this.notice=`none`),this.host.requestUpdate()))}onOverviewRevision(e){let t=this.config;if(t===void 0||e===t.revision||this.saving||this.refetching)return;if(this.dirty){if(this.conflicted)return;this.conflicted=!0,this.conflictNames=this.draft===void 0?[]:this.namesOf(this.draft,this.changesOf(this.draft)),this.notice=`conflict`,this.host.requestUpdate();return}if(this.silentFetching)return;this.silentFetching=!0;let n=this.session;na(this.deps.hass(),this.entryId).then(e=>{if(!(n!==this.session||this.saving||this.refetching)){if(this.dirty)this.onOverviewRevision(e.revision);else return this.invalidate(),this.adopt(e),this.host.requestUpdate(),this.validateEarlier()}}).catch(()=>void 0).finally(()=>{this.silentFetching=!1})}acceptRestore(){let e=this.offered;e!==void 0&&(this.offered=void 0,this.notice=`none`,this.replaceDraft(e),this.scheduleValidate(),this.host.requestUpdate())}declineRestore(){this.offered=void 0,this.forgetStored(),(this.notice===`restore`||this.notice===`restore_stale`)&&(this.notice=`none`),this.host.requestUpdate()}},gy=1e3,_y=3e4,e2=3e4,t2=5e3,n2=1e3,r2=5e3,i2=1e3;function a2(e){return e.toLowerCase().replace(/[^a-z0-9]+/g,`-`).replace(/^-+|-+$/g,``)||`site`}function o2(e){let t=e=>String(e).padStart(2,`0`);return`${e.getFullYear()}-${t(e.getMonth()+1)}-${t(e.getDate())}`}b(`load-shedder-admin-panel`,class extends v{static{this.properties={narrow:{type:Boolean},route:{attribute:!1},panel:{attribute:!1},_sites:{state:!0},_selected:{state:!0},_overview:{state:!0},_records:{state:!0},_route:{state:!0},_removed:{state:!0},_missing:{state:!0},_lost:{state:!0},_build:{state:!0},_error:{state:!0},_pending:{state:!0},_settingsFailed:{state:!0}}}static{this.styles=[...C,o`
      :host {
        min-block-size: 100%;
        background: var(--primary-background-color, transparent);
      }
      .ls-header {
        display: flex;
        align-items: center;
        gap: var(--ls-gap);
        min-block-size: 56px;
        padding-inline: 8px;
        background: var(--app-header-background-color, var(--ls-surface));
        color: var(--app-header-text-color, var(--ls-text));
        border-block-end: 1px solid var(--ls-divider);
      }
      .ls-header.ls-wide {
        background: transparent;
        color: var(--ls-text);
        border-block-end: 0;
      }
      .ls-header-title {
        flex: 1 1 auto;
        min-inline-size: 0;
        font-size: 18px;
        font-weight: 500;
        overflow-wrap: anywhere;
      }
      .ls-body {
        display: grid;
        gap: var(--ls-gap);
        padding-block: 16px;
        padding-inline: 16px;
      }
      .ls-header button {
        min-block-size: 48px;
        min-inline-size: 48px;
      }
      .ls-header .ls-icon-button {
        padding: 0;
        border: 0;
        border-radius: 50%;
        background: transparent;
        color: inherit;
      }
      :host(:dir(rtl)) .ls-back .ls-icon {
        transform: scaleX(-1);
      }
      .ls-layout {
        display: grid;
        grid-template-columns: 190px minmax(0, 1fr);
        gap: var(--ls-gap);
        align-items: start;
      }
      .ls-status-slot:empty {
        display: none;
      }
      .ls-page-title {
        margin: 0;
        font-size: 16px;
        font-weight: 500;
      }
      .ls-page-intro {
        color: var(--ls-text-secondary);
        font-size: var(--ha-font-size-s, 12.5px);
      }
      .ls-page {
        display: grid;
        gap: var(--ls-gap);
        min-inline-size: 0;
      }
    `]}constructor(){super(),this.reload=()=>location.reload(),this._translator=pr(`en`),this._now=new Date,this._running=!1,this._generation=0,this._unsubs=[],this._attempt=0,this._settings=new hy(this,{hass:()=>this._hass,storage:window.sessionStorage,setTimeout:(e,t)=>setTimeout(e,t),clearTimeout:e=>clearTimeout(e)}),this._guarded=!1,this._fieldFocus=!1,this._onBeforeUnload=e=>{this._settings.dirty&&(e.preventDefault(),e.returnValue=``)},this._onDisconnected=()=>{this._running&&(this._lost=!0)},this._onReady=()=>{let e=this._hass,t=this._selected;this._running&&e!==void 0&&(this._readBuild(e),t!==void 0&&this._open(e,t))},this._onPopState=()=>{this._fieldFocus=!1,this._fieldKey=void 0,this._route=rv(location.search),this._correctRoute();let e=new URLSearchParams(location.search).get(`config_entry`),t=this._sites?.some(t=>t.entry_id===e)??!1;e!==null&&e!==this._selected&&t&&(this._settings.dirty?(this._setEntryParam(this._selected),this._ask({kind:`switch`,entry:e})):(this._missing=!1,this._select(e,!0)))},this._monitorSwitch=()=>this.shadowRoot?.querySelector(`ls-admin-overview`)?.shadowRoot?.querySelector(`ls-admin-shedding-card`)?.shadowRoot?.querySelector(`ls-switch`),this._sheddingControl=()=>{let e=(this.shadowRoot?.querySelector(`ls-admin-overview`))?.shadowRoot?.querySelector(`ls-admin-shedding-card`);return e?.shadowRoot?.querySelector(`ls-button`)??e?.shadowRoot?.querySelector(`ls-switch`)},this.narrow=!1,this._sites=void 0,this._selected=void 0,this._overview=void 0,this._records=[],this._route=rv(location.search),this._removed=!1,this._missing=!1,this._lost=!1,this._build=``,this._error=void 0,this._pending=void 0,this._settingsFailed=!1}set hass(e){this._hass?.language!==e.language&&(this._translator=pr(e.language)),this._hass=e,this._start(),this.requestUpdate()}connectedCallback(){super.connectedCallback(),window.addEventListener(`popstate`,this._onPopState),this._start()}disconnectedCallback(){super.disconnectedCallback(),window.removeEventListener(`popstate`,this._onPopState),this._stop()}_setEntryParam(e){if(e===void 0)return;let t=new URLSearchParams(location.search);t.get(`config_entry`)!==e&&(t.set(`config_entry`,e),history.replaceState(null,``,`${location.pathname}?${t.toString()}${location.hash}`))}_section(){return this._route.section??(this.narrow?void 0:`overview`)}_go(e){this._goTo({section:e,item:void 0})}_goTo(e){(e.section!==this._route.section||e.item!==this._route.item||e.add!==this._route.add||e.page!==this._route.page)&&(history.pushState(null,``,`${location.pathname}${iv(location.search,e)}${location.hash}`),this._route=e,this._correctRoute())}_correctRoute(){let e=new URLSearchParams(location.search);if(this._route.page===`import`){let{section:t,item:n,add:r}=this._route;if(![`section`,`item`,`add`].some(t=>e.has(t))&&!t&&!n&&!r)return;let i={section:void 0,item:void 0,add:void 0,page:`import`};history.replaceState(null,``,`${location.pathname}${iv(location.search,i)}${location.hash}`),this._route=i;return}let{section:t,item:n}=this._route,r=this._settings.draft,i=e.has(`section`)&&t===void 0||e.has(`page`),a=e.has(`item`)&&t===void 0,o=t===`sources`&&n===void 0?this._route.add:void 0,s={section:t,item:t===void 0?void 0:n,add:o};if(s.item!==void 0&&r!==void 0){let e=nv(r,s.item);s=e===void 0||r.removed.has(s.item)?{section:t,item:void 0}:{section:e,item:s.item}}(i||a||s.section!==t||s.item!==n||s.add!==this._route.add||e.has(`add`)!==(s.add!==void 0))&&(history.replaceState(null,``,`${location.pathname}${iv(location.search,s)}${location.hash}`),this._route=s)}_dropItem(){let e=new URLSearchParams(location.search);if(this._route.item===void 0&&this._route.add===void 0&&!e.has(`item`)&&!e.has(`add`))return;let t={section:this._route.section,item:void 0,add:void 0};history.replaceState(null,``,`${location.pathname}${iv(location.search,t)}${location.hash}`),this._route=t}_start(){let e=this._hass;if(this._running||e===void 0||!this.isConnected||e.user?.is_admin===!1)return;this._running=!0,this._listening=e.connection,this._listening?.addEventListener?.(`disconnected`,this._onDisconnected),this._listening?.addEventListener?.(`ready`,this._onReady),this._clock=setInterval(()=>{this._now=new Date,this.requestUpdate()},e2),this._readBuild(e);let t=this._generation;gi(e).then(e=>{if(t!==this._generation||!this._running)return;this._sites=[...e].sort((e,t)=>e.name.localeCompare(t.name));let n=new URLSearchParams(location.search).get(`config_entry`),r=this._sites.find(e=>e.entry_id===n);this._missing=n!==null&&r===void 0&&this._sites.length>0;let i=r??this._sites[0];i!==void 0&&this._select(i.entry_id),this._correctRoute()},e=>{t===this._generation&&(this._sites=[],this._error=mr(e))})}_stop(){this._running=!1,this._generation+=1,this._listening?.removeEventListener?.(`disconnected`,this._onDisconnected),this._listening?.removeEventListener?.(`ready`,this._onReady),this._listening=void 0,this._clock!==void 0&&clearInterval(this._clock),this._clock=void 0,this._closeSubscriptions(),this._attempt=0,this._closeSettings(),this._syncGuard()}_closeSettings(){this._settingsRetry!==void 0&&clearTimeout(this._settingsRetry),this._settingsRetry=void 0,this._settingsFor=void 0,this._settingsFailed=!1,this._settings.close()}_openSettings(e){this._settingsFor!==e&&this._hass!==void 0&&(this._settingsFor=e,this._settings.open(e).then(()=>{this._settingsFor===e&&(this._settingsFailed=!1,this._correctRoute())},()=>{this._settingsFor===e&&(this._settingsFor=void 0,this._settingsFailed=!0,this._settingsRetry=setTimeout(()=>{this._settingsRetry=void 0,this._running&&this._selected===e&&this._openSettings(e)},r2))}))}_syncGuard(){let e=this._running&&this._settings.dirty;e!==this._guarded&&(this._guarded=e,e?window.addEventListener(`beforeunload`,this._onBeforeUnload):window.removeEventListener(`beforeunload`,this._onBeforeUnload))}updated(){this._refocus!==void 0&&this._restoreFocus(),this._syncGuard(),this._openItem()}_openItem(){let{section:e,item:t}=this._route,n=t===void 0?void 0:`${this._selected}:${e}:${t}`;if(n===void 0){this._openedItem=void 0;return}let r=this.renderRoot.querySelector(`ls-admin-settings`);if(r===null||this._openedItem===n)return;this._openedItem=n;let i=this._fieldFocus,a=this._fieldKey;this._fieldFocus=!1,this._fieldKey=void 0,r.openRow(t,i?a===void 0?`field`:{key:a}:`none`).then(e=>{if(!e||i)return;let t=this.renderRoot.querySelector(`ls-admin-item-header`);t!==null&&t.updateComplete.then(()=>t.focusTitle())})}_closeSubscriptions(){this._retry!==void 0&&clearTimeout(this._retry),this._retry=void 0;let e=this._unsubs;this._unsubs=[];for(let t of e)try{Promise.resolve(t()).catch(()=>void 0)}catch{}}_select(e,t=!1){let n=this._hass,r=this._selected!==void 0&&this._selected!==e;this._selected=e,this._overview=void 0,this._records=[],this._removed=!1,this._pending=void 0,r&&(t||this._dropItem(),this._setEntryParam(e)),this._closeSettings(),this._openSettings(e),n!==void 0&&this._open(n,e)}_open(e,t){this._closeSubscriptions();let n=++this._generation;this._attempt=0,this._connect(e,t,n)}_connect(e,t,n){let r=()=>n===this._generation;this._records=[],Promise.allSettled([_i(e,t,e=>{r()&&this._onOverview(e)}),ea(e,t,e=>{r()&&this._onTrace(e)})]).then(i=>{let a=i.flatMap(e=>e.status===`fulfilled`?[e.value]:[]);if(!r()){for(let e of a)e();return}if(a.length===i.length){this._unsubs=a,this._attempt=0,this._lost=!1;return}for(let e of a)e();this._lost=!0;let o=Math.min(gy*2**this._attempt,_y);this._attempt+=1,this._retry=setTimeout(()=>{this._retry=void 0,r()&&this._connect(this._hass??e,t,n)},o)})}_readBuild(e){hr(e).then(e=>{this._running&&typeof e?.build==`string`&&(this._build=e.build)},()=>void 0)}_onOverview(e){if(this._lost=!1,`removed`in e){this._removed=!0,this._overview=void 0;return}this._overview=e,this._correctRoute();let t=this._selected;typeof e.revision==`string`&&t!==void 0&&this._settingsFor===t&&this._settings.onOverviewRevision(e.revision)}_onTrace(e){if(this._lost=!1,e.removed===!0)return;let t=e.reset===!0?e.records:[...this._records,...e.records];this._records=t.length>i2?t.slice(-1e3):t}_siteName(){return this._overview?.name??this._sites?.find(e=>e.entry_id===this._selected)?.name??``}async _service(e,t,n){await this._callService(`load_shedder`,e,t,n)}async _callService(e,t,n,r){try{await this._hass?.callService(e,t,n,r,!1),this._error=void 0}catch(e){let t=mr(e);this._error=t===``?this._translator.t(`common.error_generic`):this._translator.t(`common.error`,{message:t})}}_ask(e,t){let n=t?.detail?.trigger;this._trigger=n??t?.currentTarget,this._pending=e}async _closeConfirm(){let e=this._trigger;this._pending=void 0,this._trigger=void 0,await this.updateComplete,e?.isConnected&&e.focus()}async _confirmed(){let e=this._pending,t=this._selected,n=this._trigger;if(e===void 0){if(this._settings.confirmRemovals.length===0)return;await this._closeConfirm(),await this._settings.save()}else if(t!==void 0)switch(await this._closeConfirm(),e.kind){case`release_all`:await this._service(`release_all`,{config_entry_id:t}),this._keepFocus(n,this._sheddingControl);return;case`monitor_only`:await this._service(`set_monitor_only`,{config_entry_id:t,enabled:e.enabled}),this._keepFocus(n,this._monitorSwitch);return;case`switch`:this._settings.discardAll(),this._missing=!1,this._select(e.entry);return;case`discard`:this._settings.discardAll();return;case`leave`:cr(e.href)}}async _cancelled(){this._pending===void 0&&this._settings.cancelRemovals(),await this._closeConfirm()}_leave(e,t){t!==void 0&&(t.preventDefault(),this._trigger=t.currentTarget),this._settings.dirty?this._pending={kind:`leave`,href:e}:cr(e)}_onAction(e){let{action:t,entityId:n,option:r,trigger:i,fallback:a,done:o}=e.detail;(t===`select_override`?this._callService(`select`,`select_option`,{option:r??``},{entity_id:n}):this._service(t,{},{entity_id:n})).then(()=>{o?.(),i!=null&&a!==void 0&&this._keepFocus(i,a)})}_keepFocus(e,t){e!==void 0&&(clearTimeout(this._refocusTimer),this._refocus={trigger:e,fallback:t},this._refocusTimer=setTimeout(()=>this._refocus=void 0,t2),this._restoreFocus())}async _restoreFocus(){let e=this._refocus,t=this.shadowRoot?.querySelector(`ls-admin-overview`);if(e===void 0||!t)return;await t.updateComplete;let n=[...t.shadowRoot?.querySelectorAll(`.ls-cards > *`)??[]];await Promise.all(n.map(e=>e.updateComplete)),this._refocus!==e||e.trigger.isConnected||(this._refocus=void 0,clearTimeout(this._refocusTimer),(document.activeElement===null||document.activeElement===document.body)&&e.fallback()?.focus())}async _export(){let e=this._hass,t=this._selected;if(e!==void 0&&t!==void 0)try{let n=await ta(e,t),r=new Blob([JSON.stringify(n,null,2)],{type:`application/json`}),i=URL.createObjectURL(r),a=document.createElement(`a`);a.href=i,a.download=`load-shedder-${a2(this._siteName())}-${o2(new Date)}.json`,a.hidden=!0,document.body.append(a),a.click(),a.remove(),setTimeout(()=>URL.revokeObjectURL(i),n2),this._error=void 0}catch(e){this._error=this._translator.t(`admin.export.failed`,{message:mr(e)})}}willUpdate(){this.setAttribute(`dir`,this._translator.dir),this._correctRoute()}_itemPage(){let{section:e,item:t}=this._route,n=this._settings.draft;if(this._route.add===`source`&&e===`sources`)return{id:`new-source`,section:`sources`,kind:`source`,name:this._translator.t(`admin.settings.new_source`),icon:`mdi:plus`,menu:{revert:!1,openInHa:!1,remove:!1}};if(t===void 0||n===void 0||!tv(e)||e===`options`||n.removed.has(t)||nv(n,t)!==e)return;let{t:r,lang:i}=this._translator,{working:a}=n,o=t in n.added,s=this._overview,c={revert:!o,openInHa:!o,remove:!0},l=e=>e===void 0?{}:{pill:e};if(t in a.sources){let e=a.sources[t],n=typeof e.kind==`string`?e.kind:``;return{id:t,section:`sources`,kind:`source`,name:z(`source`,e,r),icon:od(n),menu:c,...o||s===void 0?{}:l(sd(s,t,r,i))}}if(t in a.input_groups)return{id:t,section:`sources`,kind:`input_group`,name:z(`input_group`,a.input_groups[t],r),icon:`mdi:swap-horizontal`,menu:c};if(t in a.tiers){let e=a.tiers[t],n=typeof e.level==`number`?e.level:void 0;return{id:t,section:`tiers`,kind:`tier`,name:z(`tier`,e,r),menu:c,...n===void 0?{}:{level:n}}}return{id:t,section:`loads`,kind:`load`,name:z(`load`,a.loads[t],r),icon:`mdi:power-plug`,menu:c,...o||s===void 0?{}:l(ud(s,t,this._now.getTime(),r,i))}}_itemHeader(e,t){return g`<ls-admin-item-header
      data-item=${e.id}
      .icon=${e.icon}
      .level=${e.level}
      .name=${e.name}
      .kind=${e.kind}
      .pill=${e.pill}
      .menu=${e.menu}
      .variant=${t}
      .t=${this._translator.t}
      @ls-back=${()=>this._goTo({section:e.section,item:void 0})}
      @ls-item-menu=${t=>this._onItemMenu(e.id,t)}
    ></ls-admin-item-header>`}_onItemMenu(e,t){let n=this.renderRoot.querySelector(`ls-admin-settings`);switch(this._trigger=t.detail.trigger,t.detail.action){case`revert`:n?.revertItem(e);return;case`remove`:n?.removeItem(e);return;case`open_in_ha`:this._leave(_u)}}_onItemGone(e){if(this._route.item!==e)return;let t={section:this._route.section,item:void 0};history.replaceState(null,``,`${location.pathname}${iv(location.search,t)}${location.hash}`),this._route=t}_focusItemMenu(){this.updateComplete.then(()=>this.renderRoot.querySelector(`ls-admin-item-header`)?.focus())}_header(){let{t:e}=this._translator,t=this.narrow?this._itemPage():void 0;if(t!==void 0)return this._itemHeader(t,`bar`);let n=this._sites??[],r=this._section(),i=this._route.page===`import`,a=this.narrow&&(r!==void 0||i),o=this._siteName(),s=i&&this.narrow?e(`admin.import.title`):a?e(ev[r]):o===``?e(`admin.title`):e(`panel.title_site`,{site:o}),c=this._overview?.loads.some(e=>e.state===`shed`)??!1;return g`<div class="ls-header ${this.narrow?``:`ls-wide`}">
      ${a?g`<button
              type="button"
              class="ls-icon-button ls-back"
              aria-label=${e(`admin.nav.back`)}
              @click=${()=>i?this._go(`overview`):this._go(void 0)}
            >
              ${x(`mdi:arrow-left`)}
            </button>`:this.narrow?g`<button
                type="button"
                class="ls-icon-button"
                aria-label=${e(`panel.menu`)}
                @click=${()=>y(this,`hass-toggle-menu`,void 0)}
              >
                ${x(`mdi:menu`)}
              </button>`:_}
      <div class="ls-header-title">${s}</div>
      ${n.length>1&&!a?g`<select
              aria-label=${e(`admin.site`)}
              @change=${e=>{let t=e.target;if(this._settings.dirty&&t.value!==this._selected){let n=t.value;t.value=this._selected??n,this._ask({kind:`switch`,entry:n},e)}else this._missing=!1,this._select(t.value)}}
            >
              ${n.map(e=>g`<option value=${e.entry_id} ?selected=${e.entry_id===this._selected}>${e.name}</option>`)}
            </select>`:_}
      ${n.length>0&&this._hass?.user?.is_admin!==!1?g`<ls-admin-menu
              .anyShed=${c}
              .dirty=${this._unsaved}
              .releaseActive=${this._overview?.release_active===!0}
              .t=${e}
              @ls-menu=${e=>this._onMenu(e)}
            ></ls-admin-menu>`:_}
    </div>`}get _unsaved(){return this._settings.dirty||this._settings.notice===`restore`}_onMenu(e){switch(e.detail.action){case`export`:this._export();return;case`import`:this._unsaved||this._goTo({section:void 0,item:void 0,page:`import`});return;case`release_all`:this._ask({kind:`release_all`},e);return;case`cancel_release`:this._cancelRelease();return;case`open_in_ha`:this._leave(_u,e)}}async _cancelRelease(e){let t=this._selected;t!==void 0&&(await this._service(`cancel_release`,{config_entry_id:t}),this._keepFocus(e,this._sheddingControl))}_banners(){let{t:e}=this._translator;return g`
      ${this._build!==``&&this._build!==`376a965702e9`?g`<ls-banner
              kind="warning"
              .text=${e(`banner.reload_needed`)}
              .actionLabel=${e(`banner.reload`)}
              @ls-banner-action=${()=>this.reload()}
            ></ls-banner>`:_}
      ${this._lost?g`<ls-banner kind="warning" .text=${e(`banner.connection_lost`)}></ls-banner>`:_}
      ${this._error===void 0?_:g`<ls-banner kind="warning" .text=${this._error}></ls-banner>`}
      ${this._removed?g`<ls-banner kind="warning" .text=${e(`admin.banner.removed`)}></ls-banner>`:_}
      ${this._missing?g`<ls-banner kind="warning" .text=${e(`admin.banner.site_not_loaded`)}></ls-banner>`:_}
    `}_confirm(){let{t:e}=this._translator,t=this._settings.confirmRemovals,n=this._pending??(t.length>0?{kind:`remove`}:void 0),r=``,i=``;switch(n?.kind){case void 0:break;case`release_all`:r=e(`admin.action.release_all`),i=e(`admin.confirm.release_all`);break;case`monitor_only`:r=e(n.enabled?`admin.action.monitor_only_on`:`admin.action.monitor_only_off`),i=e(n.enabled?`admin.confirm.monitor_only_on`:`admin.confirm.monitor_only_off`);break;case`switch`:case`discard`:r=e(`admin.settings.discard`),i=e(`admin.settings.discard_confirm`);break;case`leave`:r=e(`admin.settings.open_in_ha`),i=e(`admin.settings.leave_confirm`);break;case`remove`:r=e(`admin.settings.remove`),i=`${e(`admin.settings.remove_warning`)} ${t.join(`, `)}`}return g`<ls-admin-confirm
      .open=${n!==void 0}
      .title=${r}
      .body=${i}
      .confirmLabel=${e(`admin.action.confirm`)}
      .cancelLabel=${e(`admin.action.cancel`)}
      @ls-confirm=${()=>void this._confirmed()}
      @ls-cancel=${()=>void this._cancelled()}
    ></ls-admin-confirm>`}_settingsBanners(){let{t:e}=this._translator,t=this._settings,n=e=>g`<ls-banner kind="warning" .text=${e}></ls-banner>`,r=t.entryState===null?`?`:t.entryState,i=`admin.settings.entry_state.${r}`,a=e(i)===i?r:e(i);return g`
      ${t.notice===`not_loaded`?n(e(`admin.settings.not_loaded`)):_}
      ${t.notice===`load_failed`||this._settingsFailed?n(e(`admin.settings.load_failed`)):_}
      ${t.earlierErrors?n(e(`admin.settings.earlier_problems`)):_}
      ${t.notice===`restore_stale`?n(e(`admin.settings.restore_stale`)):_}
      ${t.notice===`save_failed`?n(e(`admin.settings.save_failed`)):_}
      ${t.notice===`restore`?g`<div class="ls-banner" role="status">
              ${x(`mdi:information-outline`)}<span class="ls-grow">${e(`admin.settings.restore`)}</span>
              <button type="button" ?disabled=${t.busy} @click=${()=>t.acceptRestore()}>
                ${e(`admin.settings.restore_action`)}
              </button>
              <button type="button" ?disabled=${t.busy} @click=${()=>t.declineRestore()}>
                ${e(`admin.settings.discard`)}
              </button>
            </div>`:_}
      ${t.notice===`not_back`?g`${n(e(`admin.settings.not_back`,{state:a}))}
              <a href=${_u} @click=${e=>this._leave(_u,e)}>${e(`admin.settings.open_in_ha`)}</a>`:_}
    `}_settingsView(){let{t:e,lang:t}=this._translator,n=this._settings,r=this._selected,i=n.draft,a=n.ctx;return g`
      ${this._settingsBanners()}
      ${i===void 0&&r!==void 0&&n.notice===`none`&&!this._settingsFailed?g`<ls-banner
              kind="info"
              .text=${e(n.reloading?`admin.settings.reloading`:`admin.settings.loading`)}
            ></ls-banner>`:_}
      ${i===void 0||a===void 0||r===void 0||this._hass===void 0?_:g`<ls-admin-settings
              ?inert=${n.busy}
              .hass=${this._hass}
              .entryId=${r}
              .draft=${i}
              .ctx=${a}
              .errors=${n.errors}
              .errorLimits=${n.errorLimits}
              .narrow=${this.narrow}
              .section=${this._section()}
              .item=${this._route.item}
              .adding=${this._route.add===`source`&&this._section()===`sources`}
              .overview=${this._overview}
              .now=${this._now.getTime()}
              .t=${e}
              .lang=${t}
              .resetKey=${n.generation}
              @ls-draft-change=${e=>n.update(e.detail.draft)}
              @ls-admin-action=${e=>this._onAction(e)}
              @ls-item-pending=${e=>n.setPending(`${e.detail.id}:${e.detail.key}`,e.detail.pending)}
              @ls-open-item=${e=>this._openNewItem(e.detail.id,e.detail.created===!0)}
              @ls-add-source=${()=>this._goTo({section:`sources`,item:void 0,add:`source`})}
              @ls-add-cancel=${()=>this._goTo({section:`sources`,item:void 0})}
              @ls-item-gone=${e=>this._onItemGone(e.detail.id)}
              @ls-item-prompt-cancel=${()=>this._focusItemMenu()}
            ></ls-admin-settings>`}
    `}_firstProblem(){let e=this._settings.draft;if(e===void 0)return;let t=new Set(Object.keys(this._settings.errors).filter(e=>Object.keys(this._settings.errors[e]??{}).length>0)),{working:n}=e,r={sources:[...Object.keys(n.sources),...Object.keys(n.input_groups)],tiers:Object.keys(n.tiers),loads:Object.keys(n.loads),options:[`options`]},i=this._section(),a=[`sources`,`tiers`,`loads`,`options`].sort((e,t)=>Number(t===i)-Number(e===i));for(let e of a){let n=r[e].find(e=>t.has(e));if(n!==void 0)return n}return[...t][0]}_openNewItem(e,t){t&&(this._fieldFocus=!0);let n=this._settings.draft,r=n===void 0?void 0:nv(n,e);if(r!==void 0){if(this._route.add!==void 0){let t={section:r,item:e};history.replaceState(null,``,`${location.pathname}${iv(location.search,t)}${location.hash}`),this._route=t}else this._goTo({section:r,item:e})}}async _showProblem(){let e=this._firstProblem();e!==void 0&&await this._showItem(e)}async _showItem(e,t,n){let r=this._settings.draft,i=r===void 0?t:nv(r,e);i!==void 0&&(this._openedItem=void 0,this._fieldFocus=!0,this._fieldKey=n,this._goTo({section:i,item:e}),await this.updateComplete,this._openItem())}_changeBar(){let{t:e}=this._translator,t=this._settings,n=t.draft,r=Object.values(t.errors).reduce((e,t)=>e+Object.keys(t).length,0);return g`
      ${n!==void 0&&(t.dirty||t.inConflict)?g`<ls-admin-change-bar
              .count=${t.count}
              .problems=${r}
              .canSave=${t.canSave}
              .saving=${t.saving}
              .busy=${t.busy}
              .notice=${t.notice}
              .conflict=${t.inConflict}
              .conflictNames=${t.conflictNames}
              .narrow=${this.narrow}
              .t=${e}
              @ls-show-problems=${()=>void this._showProblem()}
              @ls-discard=${e=>t.dirty?this._ask({kind:`discard`},e):t.discardAll()}
              @ls-save=${()=>t.requestSave()}
              @ls-reload=${()=>void t.reload()}
              @ls-keep-editing=${()=>t.keepEditing()}
            ></ls-admin-change-bar>`:_}
    `}_imported(){this._settings.reload(),this._go(`overview`),y(this,`hass-notification`,{message:this._translator.t(`admin.import.done`)})}_importPage(){let e=this._selected;return e===void 0?_:g`${ar(e,g`<ls-admin-import
        .hass=${this._hass}
        .entryId=${e}
        .siteName=${this._siteName()}
        .dirty=${this._unsaved}
        .narrow=${this.narrow}
        .t=${this._translator.t}
        .lang=${this._translator.lang}
        @ls-back=${()=>this._go(`overview`)}
        @ls-imported=${()=>this._imported()}
        @ls-menu=${e=>this._onMenu(e)}
      ></ls-admin-import>`)}`}_page(e){let{t,lang:n}=this._translator,r=this._overview;if(tv(e)){let n=this._itemPage();return n===void 0?g`<div>
          <h2 class="ls-page-title">${t(ev[e])}</h2>
          <div class="ls-page-intro">${t(`admin.section.${e}.intro`)}</div>
        </div>
        ${this._settingsView()}`:g`${this.narrow?_:this._itemHeader(n,`page`)} ${this._settingsView()}`}return e===`activity`?g`<div>
          <h2 class="ls-page-title">${t(ev[e])}</h2>
          <div class="ls-page-intro">${t(`admin.section.activity.intro`)}</div>
        </div>
        ${ar(this._selected,g`<ls-admin-trace .records=${this._records} .now=${this._now} .t=${t} .lang=${n}></ls-admin-trace>`)}`:r===void 0?_:g`<ls-admin-overview
          .overview=${r}
          .now=${this._now}
          .t=${t}
          .lang=${n}
          .stored=${this._settings.storedChecked?this._settings.draft?.stored:void 0}
          .storedErrors=${this._settings.storedErrors}
          @ls-admin-action=${e=>this._onAction(e)}
          @ls-fix=${e=>void this._showItem(e.detail.id,e.detail.section,e.detail.field)}
          @ls-navigate=${e=>this._go(e.detail.section)}
          @ls-monitor-only=${e=>this._ask({kind:`monitor_only`,enabled:e.detail.enabled},e)}
          @ls-release-all=${e=>this._ask({kind:`release_all`},e)}
          @ls-cancel-release=${e=>void this._cancelRelease(e.detail?.trigger)}
        ></ls-admin-overview>`}_badges(){let e=this._settings.draft;if(e===void 0||!this._settings.storedChecked)return{};let t={},n={};for(let[t,r]of Object.entries(this._settings.errors)){if(Object.keys(r).length===0)continue;let i=nv(e,t);i!==void 0&&(n[i]=(n[i]??0)+1)}for(let e of[`sources`,`tiers`,`loads`,`options`]){let r=n[e]??0;r>0&&(t[e]={tone:`error`,label:String(r),accessible:this._translator.t(r===1?`admin.settings.problem_count_one`:`admin.settings.problem_count`,{count:r})})}let{stored:r}=e;for(let e of[`tiers`,`loads`])t[e]===void 0&&Object.keys(r[e]).length===0&&(t[e]={tone:`warning`,label:this._translator.t(`admin.nav.set_up`)});return t}_nav(e){return g`<ls-admin-nav
      .current=${this._route.page===`import`?void 0:this._section()}
      .badges=${this._badges()}
      .variant=${e}
      .t=${this._translator.t}
      @ls-navigate=${e=>this._go(e.detail.section)}
    ></ls-admin-nav>`}_content(){let{t:e}=this._translator,t=this._sites;if(t===void 0)return g`<ls-banner kind="info" .text=${e(`admin.sites_loading`)}></ls-banner>`;if(t.length===0)return g`<ls-banner kind="info" .text=${e(`admin.sites_empty`)}></ls-banner>`;let n=this._section(),r=this._route.page===`import`?this.narrow?g`<div class="ls-page">${this._importPage()}</div>`:g`<div class="ls-layout">
            ${this._nav(`side`)}
            <div class="ls-page">${this._importPage()}</div>
          </div>`:n===void 0?g`<div class="ls-page">
            <div class="ls-status-slot">
              ${this._overview===void 0?_:g`<ls-admin-status-card
                      .overview=${this._overview}
                      .t=${this._translator.t}
                      .lang=${this._translator.lang}
                    ></ls-admin-status-card>`}
            </div>
            ${this._nav(`list`)}
          </div>`:this.narrow?g`<div class="ls-page">${this._page(n)}</div>`:g`<div class="ls-layout">
              ${this._nav(`side`)}
              <div class="ls-page">${this._page(n)}</div>
            </div>`;return g`${this._confirm()} ${r} ${this._changeBar()}`}render(){if(this._hass===void 0)return _;let{t:e}=this._translator;if(this._hass.user?.is_admin===!1)return g`${this._header()}
        <div class="ls-body"><ls-banner kind="warning" .text=${e(`admin.not_admin`)}></ls-banner></div>`;try{return g`${this._header()}
        <div class="ls-body ls-container">${this._banners()} ${this._content()}</div>`}catch{return g`${this._header()}
        <div class="ls-body">
          <ls-banner kind="warning" .text=${e(`admin.banner.render_error`)}></ls-banner>
        </div>`}}});