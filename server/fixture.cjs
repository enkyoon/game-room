// Download https://storage.googleapis.com/mediapipe-assets/pose.jpg to /tmp/pose.jpg or specify POSE_IMAGE.
module.exports=async(p,mode='center')=>{
 const jpeg=require('node:fs').readFileSync(process.env.POSE_IMAGE||'/tmp/pose.jpg').toString('base64')
 await p.evaluate(async({jpeg,mode})=>{
   const img=new Image()
   img.src='data:image/jpeg;base64,'+jpeg
   await img.decode()
   window.scene=mode
   navigator.mediaDevices.getUserMedia=async()=>{
    const a=document.createElement('canvas'),g=a.getContext('2d')
    const draw=()=>{
      const portrait=innerHeight>innerWidth
      if(a.width!==(portrait?720:1280)){a.width=portrait?720:1280;a.height=portrait?1280:720}
      g.save()
      g.translate(a.width/2,a.height/2)
      if(portrait)g.rotate(Math.PI/2)
      g.fillStyle='#343647';g.fillRect(-640,-360,1280,720)
      if(scene==='center')g.drawImage(img,-435,-290,870,580)
      if(scene==='left'||scene==='both')g.drawImage(img,-635,-210,630,420)
      if(scene==='right'||scene==='both')g.drawImage(img,5,-210,630,420)
      g.restore()
    }
    draw();clearInterval(window.timer);window.timer=setInterval(draw,1000/30)
    return a.captureStream(30)
   }
 },{jpeg,mode})
}
