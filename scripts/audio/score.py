"""Render Inkveil's original chamber score offline. No external samples."""
from pathlib import Path
import sys
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
import soundfile as sf

OUT = Path(__file__).resolve().parents[2] / 'src/assets/audio'
SR = 32000
TAU = np.pi * 2
rng = np.random.default_rng(1127)


def seconds(duration):
    return np.arange(round(duration * SR)) / SR


def filter_at(x, hz, mode='low'):
    return sosfilt(butter(2, hz, mode, fs=SR, output='sos'), x)


def instrument(name, midi, length, velocity):
    hz = 440 * 2 ** ((midi - 69) / 12)
    if name in ('cello', 'veil', 'bow'):
        # Independent bow drift, swell, bridge resonances and delayed vibrato.
        short = name == 'bow'
        solo = name == 'cello'
        attack, release = (.023, .12) if short else ((.16, .43) if solo else (.68, .94))
        t = seconds(length + release)
        env = np.minimum(1, t / attack) ** .76 * np.minimum(1, (t[-1]-t) / release) ** 1.65
        env *= .86 + .14 * np.sin(TAU * t / length - .65)
        x = np.zeros_like(t)
        voices = 1 if solo else 3
        for i in range(voices):
            drift = rng.uniform(-.0026, .0026)
            vibrato = np.sin(TAU * rng.uniform(4.65, 5.57) * t + i) * min(.005, 1.05/hz)
            phase = TAU * hz / SR * np.cumsum(1 + drift + vibrato * np.minimum(t*2.5, 1)
                                               - .016*np.exp(-t*24) + .0012*np.sin(t*6+i))
            for h in range(1, 17 if solo else (10 if short else 6)):
                f = hz * h
                amp = (1 + 1.2*np.exp(-((f-510)/140)**2) + .9*np.exp(-((f-1200)/220)**2))
                x += np.sin(phase*h + rng.uniform(0,TAU)) * amp / h**(1.16 if solo or short else 1.75)
        x /= np.sqrt(voices)
        x += filter_at(rng.normal(size=t.size), [550, 3600], 'band') * (.054 if solo else .018)
        return x * env
    if name == 'drum':
        t = seconds(.98)
        x = np.sin(TAU*(hz*t+1.54*(1-np.exp(-t*54)))) * np.exp(-6*t)
        x += .58*np.sin(TAU*hz*1.53*t)*np.exp(-10*t)
        x += filter_at(rng.normal(size=t.size), 1600) * np.exp(-t*28)
        return x * np.minimum(1,t*450)
    bell = name == 'glass'
    harp = name == 'harp'
    t = seconds(length + (1.2 if bell else .63))
    phase = TAU * hz * t
    x = np.zeros_like(t)
    for i, h in enumerate([1, 2.005, 3.98, 5.44, 7.91] if bell else range(1, 14)):
        if h * hz > 11500:
            break
        # Felt hammers excite two slightly mistuned, increasingly stiff strings.
        amp = ([1, .31, .18, .072, .04][i] if bell else
               h**(-1.16) * (.41 + .59 * abs(np.sin(h*2.01))) * min(1, velocity*1.6)**(i*.24))
        bend = np.sqrt(1 + h*h*.00014)
        decay = (.99 if bell else (3.1 if harp else .89)) * (hz/300)**.32 * (1+.27*i)
        x += amp * (np.sin(phase*h*bend) + .78*np.sin(phase*h*(bend+.0015))) * np.exp(-t*decay)
    x += filter_at(rng.normal(size=t.size), 1680 if not harp else 3600)*.18*np.exp(-t*51)
    return x * np.minimum(1,t*(290 if harp else 142)) * np.minimum(1,(t[-1]-t)/.58)**2


def space(dry, tail, amount):
    result = dry.copy()
    t = seconds(tail)
    for side in (0, 1):
        ir = filter_at(rng.normal(size=t.size), 4100)
        ir *= np.minimum(1, np.maximum(0, t-.028)*17) * np.exp(-6.8*t/tail)
        ir /= np.linalg.norm(ir)
        wet = fftconvolve(.72*dry[:,side]+.28*dry[:,1-side], ir)
        # Fold the hall decay back across the loop seam.
        result[:,side] += wet[:len(dry)] * amount
        result[:len(wet)-len(dry),side] += wet[len(dry):] * amount
    return result


# Degrees from D minor. The four-note falling figure returns in the boss scores.
scale = [0, 2, 3, 5, 7, 8, 10]
def pitch(root, degree):
    return root + scale[degree % 7] + 12 * (degree // 7)


def render(name, tempo, root, changes, melody, meter=6):
    rng.bit_generator.state = np.random.default_rng(1127+tempo).bit_generator.state
    beat = 60/tempo
    dry = np.zeros((round(SR*beat*len(changes)*meter),2))
    boss = name.startswith('boss')
    title = name == 'cover'
    garden = 'garden' in name
    theater = 'theater' in name
    def play(voice, pos, degree, duration, gain, pan=0):
        start = round(SR*((bar*meter+pos)*beat + rng.uniform(-.012,.012))) % len(dry)
        gain *= rng.uniform(.91,1.065)
        y = instrument(voice,pitch(root,degree),duration*beat,gain) * gain
        y = y[:,None] * np.sqrt([1-pan,1+pan])
        first = min(len(y),len(dry)-start)
        dry[start:start+first] += y[:first]
        dry[:len(y)-first] += y[first:]
    for bar, chord in enumerate(changes):
        bass = chord if chord <= 1 else chord-7
        phase = bar // 8
        full = phase in (1,2) or boss
        play('piano',0,bass-7,meter,.51 if title else .37,-.21)
        if bar%8 != 7:
            play('veil',-.22,bass-7,meter+.31,.23 if full else .14,.21)
            play('veil',.09,bass+4,meter,.18 if full else .085,-.36)
            if full:
                play('veil',.26,chord+2,meter,.15,.54)
        if title:
            arp = [(0,4), (1,7), (2,9), (3.03,11), (4,9), (5,7)]
            if bar%4 == 3: arp = arp[:3]
            if phase == 3: arp = arp[::2]
            for at, step in arp:
                play('piano',at,bass+step,4,(.32 if at%3==0 else .22),-.32+step*.042)
        elif boss:
            rhythm = [0,1.5,3,4,5] if theater else ([0,1,2,3,4.5,5] if garden else [0,1.5,2,3,4.5])
            if bar%8==7: rhythm = [0,1,2]
            for j, at in enumerate(rhythm):
                play('bow',at,bass+([0,4,0,7,4,2][j]),.68,.48 if at%3==0 else .31,(-1)**j*.25)
            for at in ([0,3,4,5] if bar%4==3 else [0,3]):
                play('drum',at,bass-7 if at==0 else bass-3,1,.9 if at==0 else .47)
            play('glass' if theater else 'piano',.05,chord+9,4,.23,.36)
            if phase:
                play('bow',2.5,chord+4,2.4,.45,-.5)
        else:
            pattern = [0,2,4,5] if theater else ([0,1,2.5,3,5] if garden else [0,1.5,3,4])
            if bar%8!=7:
                for j, at in enumerate(pattern):
                    play('harp' if garden or not theater else 'piano',at,bass+[7,11,9,14,11][j],3,
                         .41 if j==0 else .25,(-1)**j*.4)
            if phase in (1,2) or bar%2==0:
                play('drum',0,bass-7,1,.41)
            if full:
                play('bow',3,bass,1.5,.27,-.24)
                play('drum',3.5,bass-3,1,.24)
        line = melody[bar%len(melody)]
        for i,(at,degree) in enumerate(line):
            end = line[i+1][0] if i+1<len(line) else meter
            length = end-at
            if title:
                voice = ['piano','cello','piano','piano'][phase]
                play(voice,at,degree+(0 if phase==1 else 7),length+.42,.62 if voice=='piano' else .42,.12)
                if phase==2 and i==0:
                    play('cello',at,degree-7,4.85,.41,-.35)
                if phase==3 and i==0 and bar%2==0:
                    play('glass',at+.045,degree+14,5,.145,.37)
            elif boss:
                play('cello',at,degree,length+.06,.51,.26)
                if phase or theater:
                    play('glass' if theater else 'bow',at,degree+7,length,.26,-.4)
            elif phase!=3 or bar%2==0:
                voice = 'glass' if theater else ('harp' if garden else 'piano')
                play(voice,at,degree+7,length+1,.29 if theater else .44,.2)
                if phase==2 or (phase==1 and not i):
                    play('cello',at,degree,length,.34,-.12)
    wet = space(dry,4.9 if title else (2.5 if boss else 3.9),.47 if boss else .68)
    for ch in range(2):
        # Warm up the high pass with the preceding bar.
        extended = np.r_[wet[-SR:,ch], wet[:,ch]]
        wet[:,ch] = filter_at(extended,38,'high')[SR:]
    wet = np.tanh(wet * (.135/np.std(wet))) * .92
    sf.write(OUT/(name+'.mp3'),wet,SR,compression_level=.51,bitrate_mode='VARIABLE')
    print(name,round(len(wet)/SR,2),round(abs(wet).max(),3),flush=True)


# Each pair is an eighth-note offset and a scale degree. Rests are intentional.
theme = [
 [(0,11),(2,10),(3,8),(4.5,9)], [(0,7),(4,4)], [(0,5),(2,7),(3,9),(5,10)], [(0,8)],
 [(0,9),(1,8),(3,7)], [(0,6),(3,4),(5,3)], [(0,2),(2,4),(3,7),(4,8)], [(0,4)],
 [(0,7),(2,9),(3,11)], [(0,12),(3,11),(4,9)], [(0,10),(1.5,9),(3,7)], [(0,8),(4,6)],
 [(0,5),(2,7),(3,9)], [(0,8),(3,6),(4.5,4)], [(0,7),(3,4),(5,2)], []]
archive = [[(0,4),(3,7)],[(1,9),(3,8)],[(0,6)],[],[(0,5),(2,7),(3,9)],[(0,8)],[(0,7),(3,4)],[]]
garden = [[(0,9),(2,11),(4,12)],[(0,11),(3,9)],[(1,7),(3,5)],[(0,6),(4,8)],
          [(0,9),(2,7),(4,9)],[(0,10),(3,12)],[(0,11),(3,8)],[(0,7)]]
theater = [[(0,11),(1,10),(3,8)],[(0,9),(4,7)],[(0,5),(2,7),(4,9)],[(0,8)],
           [(0,6),(1,8),(3,10)],[(0,9),(4,7)],[(0,8),(2,6),(4,4)],[]]
pieces = {
 'cover': (112,50,[0,2,5,4,5,6,0,4,0,5,3,6,5,4,0,4]*2,theme),
 'archive': (135,50,[0,5,6,4,5,4,0,0]*4,archive),
 'garden': (146,53,[2,0,5,6,2,3,4,0]*4,garden),
 'theater': (153,48,[4,0,5,4,6,2,4,4]*4,theater),
 'boss-archive': (178,50,[0,0,5,4,0,6,5,4,0,5,3,6,5,4,0,4],theme),
 'boss-garden': (194,53,[2,0,5,6,2,3,4,0]*2,garden),
 'boss-theater': (185,48,[4,0,5,4,6,2,4,4]*2,theater),
}

if __name__ == '__main__':
    for key in sys.argv[1:] or pieces:
        render(key,*pieces[key])
