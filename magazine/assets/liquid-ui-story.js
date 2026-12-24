(()=>{
 const dialog=document.querySelector('#screen-detail'),image=document.querySelector('#detail-image'),title=document.querySelector('#detail-title');
 document.querySelectorAll('[data-image]').forEach(button=>button.addEventListener('click',()=>{document.querySelector('#liquid-reel')?.pause();image.src=button.dataset.image;image.alt=button.querySelector('img').alt;title.textContent='Liquid UI · '+button.querySelector('.slide-caption b').textContent;dialog.showModal();document.querySelector('.viewer').focus({preventScroll:true})}));
 document.querySelector('#close-detail').addEventListener('click',event=>{event.preventDefault();event.stopPropagation();dialog.close()});
 dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
})();
(()=>{
 const video=document.querySelector('#liquid-reel'),play=document.querySelector('.liquid-reel-play'),poster=document.querySelector('.liquid-reel-poster');
 if(!video||!play||!poster)return;
 function showPoster(){video.controls=false;video.hidden=true;poster.hidden=false;play.hidden=false}
 const leaveFullscreen=then=>{const d=document,fs=d.fullscreenElement||d.webkitFullscreenElement;if(fs&&d.exitFullscreen)return void d.exitFullscreen().then(then,then);if(fs&&d.webkitExitFullscreen){d.webkitExitFullscreen();return void setTimeout(then,350)}if(video.webkitDisplayingFullscreen){video.webkitExitFullscreen();return void setTimeout(then,350)}then()};
 showPoster();
 play.addEventListener('click',()=>{play.hidden=true;poster.hidden=true;video.hidden=false;video.controls=true;video.play().catch(showPoster)});
 video.addEventListener('ended',()=>{video.currentTime=0;leaveFullscreen(showPoster)});
})();
