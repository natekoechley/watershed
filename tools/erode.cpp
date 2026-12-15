#include <random>
#include <cmath>
#include <algorithm>
extern "C" void erode(float *z,int W,int H,int drops){
  std::mt19937 gen(458);
  std::uniform_real_distribution<float> unit(0,1);
  for(int i=0;i<drops;i++){
    float x=3+unit(gen)*(W-6),y=3+unit(gen)*(H-6);
    float u=0,v=0,silt=0,water=1,speed=1,prev=0;
    for(int j=0;j<100;j++){
      int a=x,b=y,k=b*W+a;
      float fx=x-a,fy=y-b;
      float p=z[k],q=z[k+1],r=z[k+W],s=z[k+W+1];
      float dx=(q-p)*(1-fy)+(s-r)*fy,dy=(r-p)*(1-fx)+(s-q)*fx;
      float alt=(p*(1-fx)+q*fx)*(1-fy)+(r*(1-fx)+s*fx)*fy;
      u=.26f*u-.74f*dx;v=.26f*v-.74f*dy;
      float len=sqrt(u*u+v*v);
      if(len<.0001) break;
      u/=len;v/=len;
      float d=j?prev-alt:0;
      if(j){
        float capacity=std::max(.018f,d)*speed*water*3.2f;
        if(d<0 || capacity<silt){
          float put=d<0?std::min(silt,-d):.27f*(silt-capacity);
          z[k]+=put*(1-fx)*(1-fy);z[k+1]+=put*fx*(1-fy);
          z[k+W]+=put*(1-fx)*fy;z[k+W+1]+=put*fx*fy;silt-=put;
          if(d<-.5 && silt<.01)break;
        }else {
          float cut=std::min((capacity-silt)*.32f,d);
          for(int h=-2;h<=2;h++)for(int w=-2;w<=2;w++){
            float f=std::max(0.f,1-(w*w+h*h)*.16f);
            z[k+h*W+w]-=cut*f*.10204f;
          }
          silt+=cut;
        }
        speed=std::min(5.f,sqrtf(std::max(0.f,speed*speed+d*2)));
      }
      prev=alt;water*=.969;
      x+=u;y+=v;
      if(x<3||x>W-4||y<3||y>H-4)break;
    }
  }
}
