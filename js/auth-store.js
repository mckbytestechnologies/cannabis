/* Shared sign-in state for every page. Load it before your page script:  <script src="auth-store.js"></script>
   GAAuth.isIn()  GAAuth.get()  GAAuth.token()  GAAuth.clear()  GAAuth.checkoutUrl(url)  */
window.GAAuth = (function () {
  var K = 'ga-auth-v1';
  function get() { try { return JSON.parse(localStorage.getItem(K) || 'null'); } catch (e) { return null; } }
  return {
    get: get,
    set: function (o) { try { localStorage.setItem(K, JSON.stringify(o)); } catch (e) {} },
    clear: function () { try { localStorage.removeItem(K); } catch (e) {} },
    token: function () { var a = get(); return (a && a.token) || ''; },
    isIn: function () { return !!this.token(); },
    /* AIQ checkout accepts the customer's token as ?auth=<token> so they stay signed in at checkout */
    checkoutUrl: function (url) { var t = this.token(); return t ? url + (url.indexOf('?') > -1 ? '&' : '?') + 'auth=' + encodeURIComponent(t) : url; }
  };
})();
