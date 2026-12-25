(function(){
 var el=document.getElementById('offline-state');
 function update(){if(el)el.textContent=navigator.onLine?' · Online':' · Offline';}
 window.addEventListener('online',update);window.addEventListener('offline',update);update();
 if('serviceWorker' in navigator && (location.protocol==='https:' || location.hostname==='localhost')){
   window.addEventListener('load',function(){navigator.serviceWorker.register('./sw.js').catch(function(e){console.warn('Offline cache non attiva',e);});});
 }
})();
