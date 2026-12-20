/**
 * Leaflet + OpenStreetMap page rendered in a WebView (no Google key needed).
 * The native screen pushes state with window.mdUpdate(json) and listens for
 * {type:'tap'|'rider'} messages back.
 */
export function mapHtml(dark: boolean): string {
  const tiles = dark
    ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
    : 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
  const attribution = dark
    ? '&copy; OpenStreetMap contributors &copy; CARTO'
    : '&copy; OpenStreetMap contributors';
  return `<!DOCTYPE html><html><head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
<style>
  html,body,#map{height:100%;margin:0;background:${dark ? '#0B1712' : '#F7F8F4'}}
  .dot{border-radius:50%;border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4)}
  .sel{outline:3px solid #F3B33D}
  .pin{width:14px;height:14px;border-radius:4px;border:2px solid #fff;box-shadow:0 1px 3px rgba(0,0,0,.4)}
  .leaflet-popup-content{font-family:sans-serif;font-size:13px}
  #msg{position:absolute;top:8px;left:8px;right:8px;z-index:1000;font-family:sans-serif;font-size:13px;color:#b42318;display:none;background:#fff;padding:8px;border-radius:8px}
</style></head><body><div id="map"></div><div id="msg"></div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script>
(function(){
  function post(o){ window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify(o)); }
  if (!window.L) { var m=document.getElementById('msg'); m.style.display='block'; m.textContent='Map could not load. Check your internet connection.'; post({type:'error'}); return; }
  var map = L.map('map', { zoomControl: true }).setView([9.082, 8.6753], 6);
  L.tileLayer('${tiles}', { maxZoom: 19, attribution: '${attribution}' }).addTo(map);
  var layer = L.layerGroup().addTo(map);
  var placing = false, fitKey = null;
  map.on('click', function(e){ if (placing) post({ type:'tap', latitude:e.latlng.lat, longitude:e.latlng.lng }); });
  window.mdUpdate = function(s){
    placing = !!s.placing;
    layer.clearLayers();
    var pts = [];
    (s.points||[]).forEach(function(p){
      if (p.latitude == null || p.longitude == null) return;
      var icon = L.divIcon({ className:'', html:'<div class="pin" style="background:'+(p.kind==='vendor'?'#F3B33D':'#7c3aed')+'"></div>', iconSize:[14,14], iconAnchor:[7,7] });
      L.marker([p.latitude,p.longitude],{icon:icon}).bindPopup('<b>'+p.name+'</b><br>'+(p.kind==='vendor'?'Vendor':'Location')).addTo(layer);
      pts.push([p.latitude,p.longitude]);
    });
    (s.riders||[]).forEach(function(r){
      var sel = r.riderId === s.selected;
      var size = sel ? 22 : 18;
      var icon = L.divIcon({ className:'', html:'<div class="dot'+(sel?' sel':'')+'" style="width:'+size+'px;height:'+size+'px;background:'+r.color+'"></div>', iconSize:[size,size], iconAnchor:[size/2,size/2] });
      var mk = L.marker([r.latitude,r.longitude],{icon:icon, zIndexOffset: sel?1000:0}).bindPopup('<b>'+r.displayName+'</b><br>'+r.label+(r.open?' · '+r.open+' open':'')+'<br>'+r.seen);
      mk.on('click', function(){ post({ type:'rider', riderId:r.riderId }); });
      mk.addTo(layer);
      if (sel) { map.setView([r.latitude,r.longitude], Math.max(map.getZoom(), 16)); mk.openPopup(); }
      pts.push([r.latitude,r.longitude]);
    });
    if (s.fitKey !== fitKey && pts.length) {
      fitKey = s.fitKey;
      if (pts.length === 1) map.setView(pts[0], 16); else map.fitBounds(pts, { padding:[30,30], maxZoom:17 });
    }
    document.getElementById('map').style.cursor = placing ? 'crosshair' : '';
  };
  post({ type:'ready' });
})();
</script></body></html>`;
}
