"""Bake short mono cues into one sample-accurate Web Audio sprite."""
import json
from score import OUT, SR, TAU, rng, seconds, filter_at, instrument, sf, np, fftconvolve

bank = []
index = {}
mix = np.zeros(SR*6)


def add(x, at=0, level=1):
    start = round(SR*at)
    mix[start:start+len(x)] += x*level


def ring(freq, life, amp, at=0, ratios=(1, 2.74, 4.51, 6.72), sweep=0):
    t = seconds(life)
    env = np.minimum(1,t*520)
    for i, r in enumerate(ratios):
        if freq*r < SR*.44:
            phase = TAU*r*freq*(t+sweep*.026*(1-np.exp(-t/.026)))
            add(np.sin(phase)*np.exp(-(5+1.65*i)*t/life)*env,at,amp/(i+1))


def rustle(life, lo, hi, amp, at=0, peak=.18, rough=0):
    t = seconds(life)
    noise = filter_at(rng.normal(size=t.size), [lo,hi], 'band')
    u = t / life
    env = np.where(u<peak,u/peak,(1-u)/(1-peak))**1.65
    if rough:
        env *= .28+np.sin(t*rough + np.sin(t*31)*1.8)**2
    add(noise*env,at,amp/np.std(noise))


def drop(at=0, amp=.36, scale=1):
    ring(790*scale,.086,amp,at,(1,1.76),-.73)
    ring(173*scale,.074,amp*.49,at,sweep=1.3)


def ink(at=0, amp=1, length=.19):
    rustle(length,95,1150,.31*amp,at,.09,94)
    rustle(length*.48,1300,5400,.12*amp,at,.11,118)
    for i in range(15):
        drop(at+rng.uniform(0,length),amp*rng.uniform(.032,.155),rng.uniform(.41,1.85))


def slam(at=0, amp=1, f=68):
    ring(f,.64,.81*amp,at,(1,1.61,2.38),1.93)
    rustle(.25,90,2100,.31*amp,at,.022)
    rustle(.13,1920,6500,.13*amp,at,.05)
    ink(at+.013,.47*amp)


def sweep(at=0, life=.22, amp=1, peak=.23):
    rustle(life,180,800,amp*.42,at,peak)
    rustle(life*.87,920,3900,amp*.26,at+life*.09,peak)
    rustle(life*.65,4150,9200,amp*.11,at+life*.15,peak)


def blade(at=0, amp=1):
    sweep(at,.19,amp)
    ring(1460,.27,amp*.19,at+.028,(1,1.69,2.613),.19)
    ring(380,.12,amp*.37,at+.023,sweep=1.68)
    ink(at+.046,amp*.38,.09)


def notes(keys, spacing, life=1, at=0, amp=.34, voice='glass'):
    for i,key in enumerate(keys):
        add(instrument(voice,key,life,.6),at+i*spacing,amp*(.9**i))


def save(name, duration, hall=0):
    n = round(SR*duration)
    x = mix[:n].copy()
    if hall:
        t = seconds(min(duration,2.8))
        ir = filter_at(rng.normal(size=t.size),4700)*np.exp(-t*6/t[-1])*np.minimum(t*40,1)
        x += hall*fftconvolve(x,ir/np.linalg.norm(ir))[:n]
    x[:20] *= np.linspace(0,1,20)
    fade = min(round(.13*SR), n//4)
    x[-fade:] *= np.linspace(1,0,fade)
    x = np.tanh(x*.26 / max(.001,np.percentile(abs(x),98)))
    index[name] = [round(sum(len(z) for z in bank)/SR,5), duration]
    bank.extend([x,np.zeros(1280)])
    mix.fill(0)


blade()
save('katana',.32,.14)
slam(f=103)
ring(680,.17,.43,.016,(1,1.35),1.4)
rustle(.165,800,5500,.35,peak=.024)
ring(2350,.14,.14,.084)
save('pistols',.33,.25)
sweep(life=.43,peak=.36)
rustle(.46,1250,5400,.22,.012,.3,136)
ink(.13,.93,.29)
save('brush',.56)
ink(0,1,.31)
drop(.025,.66,.47)
drop(.19,.46,.85)
save('inkwell',.48,.23)
slam(f=59)
ring(221,.42,.34,.012,(1,1.39,2.5))
ring(380,.16,.24,.076)
save('seal',.66,.37)
for i in range(5):
    ring(rng.uniform(1240,2730),.12,.23,.023*i)
blade(.04,.77)
save('kusarigama',.36,.14)
ring(172,.37,.55,0,(1,2,3,5,6,9),.48)
ring(334,.25,.28,.012,(1,2,4),.16)
rustle(.08,550,6700,.24,peak=.04)
sweep(.022,.27,.68)
save('bow',.39,.15)
for i in range(5):
    sweep(i*.069,.136,.74-i*.07)
    ring(490-i*38,.16,.17,i*.069,sweep=.18)
save('disc',.48)
sweep(0,.31,.82,.64)
ring(575,.26,.34,.17,(1,1.51,2.62),-.35)
save('return',.46)
ink(0,.86,.13)
ring(186,.135,.34,sweep=1.43)
save('hit',.19)
ink(0,1,.21)
ring(111,.26,.52,sweep=1.23)
save('death',.32)
slam(f=76)
save('impact',.52)
ring(81,.38,.86,0,(1,1.058,2.42),1.34)
rustle(.23,180,1760,.25,peak=.05,rough=212)
ring(122,.26,.63,.106,sweep=.71)
save('hurt',.49)
drop(0,.25,1.18)
ring(587.33,.26,.57,ratios=(1,2,3))
save('pickup',.26,.17)
ring(1174.66,.29,.52)
ring(1760,.26,.42,.055)
save('coin',.35,.17)
notes([74,81],.075,.22)
save('heal',.58,.22)
rustle(.112,590,4080,.085,peak=.32,rough=119)
ring(846,.16,.12,.012)
save('hover',.18)
rustle(.26,430,4300,.14,peak=.22,rough=115)
ring(268,.17,.41,sweep=.16)
notes([62,69],.045,.24,amp=.18)
save('confirm',.47,.16)
sweep(0,.35,1,.35)
rustle(.31,430,2850,.31,rough=193)
save('dash',.37)
notes([62,69,76,77,81],.079,.59)
rustle(.32,1350,3500,.096,peak=.25,rough=74)
save('level',1.34,.43)
notes([38,50,57,65,69,76],.097,1.62,amp=.62,voice='piano')
notes([81,86],.25,1.6,.59)
save('won',3.6,.76)
notes([50,45,41,38],.32,1.91,amp=.48,voice='piano')
rustle(1.68,68,880,.106,peak=.21)
save('lost',3.55,.83)

# Ritual, enemy entrances, and phase transitions.
sweep(0,.72,1,.93)
ink(.12,.63,.54)
for i in range(8):
    drop(.48*(1-(1-i/8)**2),.18,.48+i*.19)
save('merge',.72,.44)
slam()
notes([38,50,57,65],.036,1.43,amp=.55,voice='piano')
notes([69,76,81,86],.078,1.5,.09)
save('reveal',2.53,.79)
sweep(0,1.64,.76,.81)
rustle(1.9,85,540,.34,peak=.68,rough=21)
ink(.08,.58,1.49)
ring(112,1.81,.48,0,(1,1.49,2.04),-.63)
save('summon',2.14,.59)
slam()
slam(.19,.74,52)
ring(73,2.49,.72,.08,(1,1.52,2.23,3.04))
save('entrance',2.46,.72)
slam()
ink(.08,1,.58)
notes([57,62,69],.119,.89,.12)
save('vanish',1.88,.62)
rustle(.48,190,1300,.32,peak=.74,rough=128)
ring(142,.51,.33,.015,(1,1.05,2.13),-.49)
save('warning',.5,.21)
sweep(0,.45,1,.78)
rustle(.48,410,1520,.25,peak=.82,rough=97)
save('binding-pull',.48)
slam(f=52)
rustle(.35,115,1000,.49,.021,.05,95)
ring(94,.54,.66,.033,(1,1.42,2.75))
save('binding-slam',.88,.49)
sweep(life=.24)
ink(.08,.66)
save('paper-land',.38)
ring(428,.46,.62,0,(1,2,2.99,5.17),1.58)
rustle(.12,1000,7800,.43,peak=.12)
save('string-snap',.55,.44)
ring(137,.34,.62,0,(1,1.48,2.61),.44)
rustle(.21,220,1600,.3,peak=.053)
ring(228,.17,.37,.076)
save('wood-step',.43,.23)
slam(f=48)
for i in range(10):
    ring(rng.uniform(150,630),.32,.4-i*.027,i*.052)
    rustle(.28,190,3200,.21,i*.065,.042,65)
save('stage-crash',1.4,.65)
sweep(0,.4)
for i in range(6):
    ring(560*2**(i/6),.42,.16,i*.032)
save('petals',.64,.35)
ink(0,.77,.33)
slam(.045,.84,82)
notes([65,72],.051,.45,.03)
save('bloom',.81,.37)
rustle(.78,210,3300,.35,peak=.31,rough=118)
for i in range(8):
    ring(rng.uniform(224,750),.21,.28,i*.043,sweep=.76)
save('thorns',.85,.23)

# Four signatures: page, scar, quill and a drawn bow.
sweep(0,.26,1,.86)
rustle(.24,1600,5100,.23,peak=.67,rough=147)
save('page-gather',.26)
slam()
sweep(0,.68)
notes([62,69,74],.065,.81,amp=.45)
save('page-release',1.42,.54)
ink(0,1,.19)
sweep(0,.25,1,.84)
save('ink-gather',.25)
blade()
sweep(.03,.245)
save('ink-dash',.33,.21)
blade()
blade(.059)
slam(.067,1,49)
ink(.12,1,.33)
ring(727,.78,.26,.08)
save('ink-seam',1.12,.57)
rustle(.47,1270,5100,.24,peak=.4,rough=46)
notes([69,74],.115,.33)
save('quill-write',.66,.28)
ring(293.66,.91,.56,0,(1,1.501,2,3))
rustle(.36,210,2800,.34,peak=.22)
save('margin-seal',.98,.51)
rustle(.27,630,4680,.26,peak=.26,rough=74)
drop(.09,.36)
save('quill-line',.31)
slam()
ink(.03,.94,.49)
notes([50,57,62],.033,.92,amp=.46)
save('margin-impact',1.44,.63)
rustle(.48,250,1320,.3,peak=.9,rough=175)
notes([57,64,69,76],.108,.35,amp=.19)
save('draw',.75,.31)
ring(590,.32,.41,0,(1,2,3),.33)
sweep(0,.26)
save('arrow',.34,.28)
# The puppet's masks are hollow porcelain over a wooden stage.
slam(0,.69,81)
for i in range(13):
    ring(rng.uniform(730,3190),rng.uniform(.09,.32),.39/(1+i*.28),.004+i**1.42*.009)
    rustle(.093,1650,6100,.16/(1+i*.22),.016+i*.02,.07)
save('porcelain',.82,.46)
for i in range(15):
    ring(135+i*3,.17,.5-i*.018,.106*i-.0015*i*i,(1,1.38,2.1),.11)
rustle(1.34,180,960,.35,peak=.7,rough=69)
save('roll',1.35,.18)
sweep(0,.39,.87,.26)
rustle(.42,210,1750,.4,.039,.26,156)
ring(136,.3,.52,.12,(1,1.36,2.57),.54)
save('scrape',.54,.28)
rustle(.24,480,2800,.26,peak=.28,rough=90)
ring(410,.15,.15,.03,(1,1.62),-.6)
save('spit',.27,.14)
sf.write(OUT/'foley.wav',np.concatenate(bank),SR,subtype='PCM_16')
(OUT/'foley.json').write_text(json.dumps(index,indent=2)+'\n')
