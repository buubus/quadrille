/* Quadrille : partie propre à l'application Android.
 *
 * Ce fichier n'est chargé que dans l'application (scripts/build-www.mjs l'ajoute
 * à www/index.html). Le site web ne le charge pas et reste tel quel.
 *
 * Il fournit window.QuadrilleApp, que le jeu utilise pour :
 *   - savoir si les archives sont débloquées (achat unique sur Google Play) ;
 *   - lancer l'achat ou le restaurer ;
 *   - afficher la publicité aux joueurs qui n'ont pas acheté.
 *
 * Les modules natifs sont appelés par Capacitor.nativePromise, sans outil de
 * compilation : NativePurchases (@capgo/native-purchases) et AdMob
 * (@capacitor-community/admob).
 */
(function () {
  "use strict";

  var cap = window.Capacitor;
  if (!cap || !cap.isNativePlatform || !cap.isNativePlatform()) return;

  /* ------------------------------------------------------------------ *
   *  Réglages à remplir avant la mise en ligne.
   *  PRODUCT_ID : identifiant du produit créé dans Play Console
   *               (produit intégré à l'application, achat unique, 4,99 €).
   *  AD_UNITS   : identifiants des blocs d'annonces AdMob. Tant qu'ils sont
   *               vides, l'application affiche les annonces de test de Google.
   * ------------------------------------------------------------------ */
  var PRODUCT_ID = "archives";
  var AD_UNITS = { banner: "", interstitial: "" };
  var TEST_UNITS = {
    banner: "ca-app-pub-3940256099942544/9214589741",
    interstitial: "ca-app-pub-3940256099942544/1033173712"
  };
  var ADS_TESTING = !AD_UNITS.banner || !AD_UNITS.interstitial;
  var BANNER_SPACE = "72px";       /* place laissée sous le jeu pour la bannière */

  var KEY_UNLOCK = "cx:unlock";
  var KEY_LAST_AD = "cx:lastInterstitial";

  function call(plugin, method, options) {
    return cap.nativePromise(plugin, method, options || {});
  }
  function readLS(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function writeLS(k, v) {
    try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {}
  }
  function today() {
    var d = new Date();
    return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
  }

  var state = {
    unlocked: readLS(KEY_UNLOCK) === "1",   /* réponse rapide, vérifiée ensuite auprès de Google */
    price: "",
    adsReady: false,
    bannerShown: false
  };
  var listeners = [];
  function changed() { listeners.forEach(function (cb) { try { cb(); } catch (e) {} }); }

  function setUnlocked(v) {
    var was = state.unlocked;
    state.unlocked = !!v;
    writeLS(KEY_UNLOCK, v ? "1" : null);
    if (v) hideBanner(); else showBanner();
    if (was !== state.unlocked) changed();
  }

  /* ---------------- achat ---------------- */
  /* États Google Play (Purchase.PurchaseState), renvoyés en texte par le
     module : "1" = payé, "2" = paiement en attente (par exemple en espèces
     dans un commerce). */
  var PAID = "1", WAITING = "2";
  function owned(purchases) {
    return (purchases || []).some(function (p) {
      return p.productIdentifier === PRODUCT_ID && String(p.purchaseState) === PAID;
    });
  }
  function pending(purchases) {
    return (purchases || []).some(function (p) {
      return p.productIdentifier === PRODUCT_ID && String(p.purchaseState) === WAITING;
    });
  }

  /* Demande à Google Play ce que le joueur possède. Si Google ne répond pas
     (pas de réseau), on garde la dernière réponse connue.
     restorePurchases confirme d'abord à Google les achats payés mais pas
     encore confirmés (paiement en attente devenu payé, application fermée
     pendant l'achat). Google rembourse un achat non confirmé sous 3 jours. */
  function refresh() {
    return call("NativePurchases", "restorePurchases")["catch"](function () {}).then(function () {
      return call("NativePurchases", "getPurchases", { productType: "inapp" });
    }).then(function (r) {
      setUnlocked(owned(r && r.purchases));
      return state.unlocked;
    }, function () { return state.unlocked; });
  }

  function loadPrice() {
    return call("NativePurchases", "getProducts", {
      productIdentifiers: [PRODUCT_ID], productType: "inapp"
    }).then(function (r) {
      var p = r && r.products && r.products[0];
      if (p && p.priceString) { state.price = p.priceString; changed(); }
    }, function () {});
  }

  /* Résultat : "ok", "pending", "cancelled" ou "error". */
  function buy() {
    return call("NativePurchases", "purchaseProduct", {
      productIdentifier: PRODUCT_ID,
      productType: "inapp",
      isConsumable: false
    }).then(function (t) {
      if (t && String(t.purchaseState) === WAITING) return "pending";
      setUnlocked(true);
      return "ok";
    }, function (err) {
      var code = String((err && err.code) || "");
      var msg = (code + " " + String((err && err.message) || "")).toLowerCase();
      if (code === "PURCHASE_PENDING") return "pending";
      if (msg.indexOf("cancel") >= 0) return "cancelled";
      if (msg.indexOf("already") >= 0 || msg.indexOf("owned") >= 0) {
        return refresh().then(function (ok) { return ok ? "ok" : "error"; });
      }
      return "error";
    });
  }

  /* Résultat : "ok", "pending", "none" ou "error". */
  function restore() {
    return call("NativePurchases", "restorePurchases").then(function () {
      return call("NativePurchases", "getPurchases", { productType: "inapp" });
    }).then(function (r) {
      var list = r && r.purchases;
      if (owned(list)) { setUnlocked(true); return "ok"; }
      return pending(list) ? "pending" : "none";
    }, function () { return "error"; });
  }

  /* ---------------- publicité ---------------- */
  function unit(kind) { return AD_UNITS[kind] || TEST_UNITS[kind]; }

  function showBanner() {
    if (!state.adsReady || state.unlocked || state.bannerShown) return;
    state.bannerShown = true;
    document.body.style.paddingBottom = BANNER_SPACE;
    call("AdMob", "showBanner", {
      adId: unit("banner"),
      adSize: "ADAPTIVE_BANNER",
      position: "BOTTOM_CENTER",
      margin: 0,
      isTesting: ADS_TESTING
    })["catch"](function () {
      state.bannerShown = false;
      document.body.style.paddingBottom = "";
    });
  }

  function hideBanner() {
    if (!state.bannerShown) return;
    state.bannerShown = false;
    document.body.style.paddingBottom = "";
    call("AdMob", "removeBanner")["catch"](function () {});
  }

  /* Une annonce plein écran au plus par jour, après la grille du jour. */
  function onFinished(isToday) {
    if (!isToday || !state.adsReady || state.unlocked) return;
    if (readLS(KEY_LAST_AD) === today()) return;
    writeLS(KEY_LAST_AD, today());
    call("AdMob", "prepareInterstitial", { adId: unit("interstitial"), isTesting: ADS_TESTING })
      .then(function () {
        setTimeout(function () {
          call("AdMob", "showInterstitial")["catch"](function () {});
        }, 1500);
      })["catch"](function () {});
  }

  /* Au Royaume-Uni et dans l'UE, Google demande d'abord le consentement du
     joueur (écran fourni par Google). On n'affiche de publicité que si Google
     indique qu'on peut en demander. */
  function startAds() {
    return call("AdMob", "initialize", { initializeForTesting: ADS_TESTING })
      .then(function () { return call("AdMob", "requestConsentInfo"); })
      .then(function (info) {
        if (info && info.isConsentFormAvailable && info.status === "REQUIRED") {
          return call("AdMob", "showConsentForm");
        }
        return info;
      })
      .then(function (info) {
        state.adsReady = !!(info && info.canRequestAds);
        showBanner();
      })["catch"](function () {});
  }

  /* Permet au joueur de revoir ses choix de consentement. */
  function privacyOptions() {
    return call("AdMob", "showPrivacyOptionsForm")["catch"](function () {});
  }

  window.QuadrilleApp = {
    unlocked: function () { return state.unlocked; },
    price: function () { return state.price; },
    buy: buy,
    restore: restore,
    onFinished: onFinished,
    privacyOptions: privacyOptions,
    onChange: function (cb) { listeners.push(cb); }
  };

  refresh().then(function () {
    loadPrice();
    if (!state.unlocked) startAds();
  });

  /* Un paiement en attente peut aboutir pendant que l'application est en
     arrière-plan : on revérifie quand le joueur y revient. */
  var lastCheck = Date.now();
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState !== "visible") return;
    if (Date.now() - lastCheck < 60000) return;
    lastCheck = Date.now();
    refresh();
  });
})();
