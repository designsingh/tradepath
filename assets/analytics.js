// TradePath Analytics & Affiliate Tracking
// GA4 integration with event tracking for affiliate links, outbound links, guide views, and wallet actions
//
// Configuration:
// - Default measurement ID: G-41GKSSZCE2 (set in meta tag)
// - Can be overridden via Netlify environment variable by injecting different meta tag value
// - To disable analytics, set meta tag content to empty string
//
// Key Events (to configure in GA4 admin):
// - affiliate_click: Track when users click affiliate training/product links

(function() {
  'use strict';

  // Configuration: reads GA4 measurement ID from meta tag
  // Default is G-41GKSSZCE2, can be overridden via Netlify env var injection
  const measurementId = document.querySelector('meta[name="ga4-measurement-id"]')?.content || '';
  
  // Only initialize if measurement ID is provided
  if (!measurementId) {
    console.log('[Analytics] GA4 not configured - skipping initialization');
    return;
  }

  // Load GA4 script
  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
  document.head.appendChild(script);

  // Initialize gtag
  window.dataLayer = window.dataLayer || [];
  function gtag() { dataLayer.push(arguments); }
  window.gtag = gtag;
  
  gtag('js', new Date());
  gtag('config', measurementId, {
    'anonymize_ip': true,
    'cookie_flags': 'SameSite=None;Secure'
  });

  console.log('[Analytics] GA4 initialized with ID:', measurementId);

  // Track affiliate link clicks
  document.addEventListener('click', function(e) {
    const link = e.target.closest('a[data-provider]');
    if (link) {
      const provider = link.getAttribute('data-provider');
      const course = link.getAttribute('data-course') || 'Unknown';
      const placement = link.getAttribute('data-placement') || 'unknown';
      const url = link.href;
      
      gtag('event', 'affiliate_click', {
        'provider': provider,
        'course': course,
        'placement': placement,
        'page_location': window.location.href
      });
      
      console.log('[Analytics] Affiliate click:', provider, course, placement);
    }
  });

  // Track outbound link clicks (non-affiliate external links)
  document.addEventListener('click', function(e) {
    const link = e.target.closest('a[href^="http"]');
    if (link && !link.hasAttribute('data-provider')) {
      const url = link.href;
      const hostname = new URL(url).hostname;
      
      // Skip tracking for internal links
      if (hostname === window.location.hostname) {
        return;
      }

      gtag('event', 'outbound_click', {
        'link_url': url,
        'link_domain': hostname,
        'page': window.location.pathname
      });
      
      console.log('[Analytics] Outbound click:', hostname);
    }
  });

  // Track guide views (pages under /guides/)
  if (window.location.pathname.startsWith('/tradepath/guides/') && window.location.pathname !== '/tradepath/guides/') {
    const guideName = document.querySelector('h1')?.textContent?.trim() || 'Unknown Guide';
    gtag('event', 'guide_view', {
      'guide_name': guideName,
      'guide_path': window.location.pathname
    });
    console.log('[Analytics] Guide view:', guideName);
  }

  // Track wallet actions (credential storage)
  // Listen for wallet-specific events that the wallet feature may dispatch
  window.addEventListener('wallet_action', function(e) {
    gtag('event', 'wallet_action', {
      'action_type': e.detail.action || 'unknown',
      'credential_type': e.detail.type || 'unknown'
    });
    console.log('[Analytics] Wallet action:', e.detail);
  });

  // Track when users navigate to the wallet page
  if (window.location.pathname === '/tradepath/wallet/' || window.location.pathname === '/tradepath/wallet/index.html') {
    gtag('event', 'wallet_visit', {
      'page': window.location.pathname
    });
    console.log('[Analytics] Wallet visit');
  }

})();

// Affiliate Disclosure Component
// Automatically displays on pages that contain affiliate links
(function() {
  'use strict';

  // Check if page has affiliate links (data-provider attribute)
  const hasAffiliateLinks = document.querySelector('a[data-provider]');
  
  if (hasAffiliateLinks) {
    // Create disclosure notice
    const notice = document.createElement('div');
    notice.className = 'callout affiliate-disclosure';
    notice.style.cssText = 'margin: 20px 0; border-left: 4px solid #d9f176;';
    notice.innerHTML = `
      <strong>Affiliate Disclosure:</strong> Some links on this page may earn TradePath a commission if you make a purchase, at no extra cost to you. 
      <a href="/tradepath/disclosure/" style="text-decoration: underline;">Learn more</a>
    `;

    // Insert after first section or main content header
    const insertTarget = document.querySelector('main .pagehead') || 
                        document.querySelector('main .section') ||
                        document.querySelector('main');
    
    if (insertTarget) {
      if (insertTarget.classList.contains('pagehead') || insertTarget.classList.contains('section')) {
        insertTarget.insertAdjacentElement('afterend', notice);
      } else {
        insertTarget.insertBefore(notice, insertTarget.firstChild);
      }
      console.log('[Affiliate] Disclosure notice displayed');
    }
  }

  // Add rel attributes to affiliate links
  document.querySelectorAll('a[data-provider]').forEach(function(link) {
    // Ensure proper rel attributes for affiliate links
    const currentRel = link.getAttribute('rel') || '';
    const relValues = new Set(currentRel.split(/\s+/).filter(Boolean));
    
    relValues.add('sponsored');
    relValues.add('nofollow');
    relValues.add('noopener');
    
    link.setAttribute('rel', Array.from(relValues).join(' '));
  });

})();
