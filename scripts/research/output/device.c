// A virtual audio endpoint for the private Sundrift test server. No audio
// device access. Only the marker times and consumer diagnostics are saved.
#define _GNU_SOURCE
#include <errno.h>
#include <fcntl.h>
#include <math.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <sys/stat.h>
#include <time.h>
#include <unistd.h>
#include <string.h>
#define FRAMES 48
#define MS 1000000LL
static int64_t ns(clockid_t type) {
    struct timespec now;
    if (clock_gettime(type,&now)) { perror("clock_gettime"); exit(1); }
    return now.tv_sec*1000000000LL+now.tv_nsec;
}
int main(void) {
    struct stat s;
    if (lstat("output",&s) || !S_ISFIFO(s.st_mode) || s.st_uid!=getuid()) return 1;
    int fd=open("output",O_RDWR|O_CLOEXEC|O_NOFOLLOW);
    if (fd<0) { perror("FIFO"); return 1; }
    int size=fcntl(fd,F_SETPIPE_SZ,4096);
    if(size<4096) { perror("F_SETPIPE_SZ"); return 1; }
    printf("READY %d\n",size);
    fflush(stdout);
    int64_t next=0,previous=0,lastBlock=0;
    int64_t played=0,late=0,lost=0,longest=0;
    int16_t block[2*FRAMES];
    for(;;) {
        size_t filled=0;
        while(filled<sizeof(block)){
            ssize_t n=read(fd,((char*)block)+filled,sizeof(block)-filled);
            if(n<0 && errno==EINTR) continue;
            if(n<=0) return 1;
            filled+=(size_t)n;
        }
        if(next){
            struct timespec t={.tv_sec=next/1000000000LL,.tv_nsec=next%1000000000LL};
            while(clock_nanosleep(CLOCK_MONOTONIC,TIMER_ABSTIME,&t,NULL)==EINTR) {}
        }
        int64_t actual=ns(CLOCK_MONOTONIC);
        // An absolute-period device clock must not permanently slow down
        // when this process misses a wake-up. Record scheduler gaps once,
        // drain any waiting blocks, and keep the original deadline. Only
        // re-anchor after a long interruption, e.g. between two contexts.
        // Marker times always use the actual wake-up, never the deadline.
        if(next && actual-next>MS)late++;
        if(lastBlock){
            int64_t extra=actual-lastBlock-MS;
            if(extra>longest)longest=extra;
            if(extra>5*MS)lost+=extra;
            if(extra>250*MS)next=actual;
        }else next=actual;
        lastBlock=actual;
        next+=MS;
        for(int i=0;i<FRAMES;i++) {
            if(abs((int)block[2*i])<2600 && abs((int)block[2*i+1])<2600) continue;
            if(played+i-previous>4800 || !previous) {
                double offset=(double)i/48.;
                printf("PIP %.4f %lld %lld %.4f %.4f %.4f\n",
                    ns(CLOCK_REALTIME)/1e6+offset,(long long)(played+i),
                    (long long)late, lost/1e6,longest/1e6,actual/1e6+offset);
                fflush(stdout);
                longest=0;
            }
            previous=played+i;
        }
        played+=FRAMES;
    }
}
