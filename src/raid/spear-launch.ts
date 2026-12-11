/** Ground distance is integrated by the simulation; height only affects the drawing. */
export interface SpearLaunch { start:number; dx:number; dy:number; peak:number }
const flightTime=.34
export const spearLandingEnd=flightTime+.11

export function launchPose(launch:SpearLaunch,time:number) {
  const age=Math.max(0,time-launch.start)
  const u=Math.min(1,age/flightTime)
  const travel=u*(2-u)
  const landing=Math.max(0,Math.min(1,(age-flightTime)/(spearLandingEnd-flightTime)))
  return {travel,height:launch.peak*4*u*(1-u),tilt:Math.sign(launch.dx)*.48*Math.sin(Math.PI*u),
    landing,compression:Math.sin(Math.PI*landing)}
}
