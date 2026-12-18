// Local joints on the camera-facing grid. Work in right-facing coordinates
// before mirroring so each limb keeps the same pivot on turns.
export const gardenRig = `
  float kind = atlasPose.x;
  float face = 1.0 - 2.0 * atlasPose.y;
  float x = position.x * face;
  float h = position.y + 0.404296875;
  float stride = gardenMotion.x, wind = gardenMotion.y, strike = gardenMotion.z;
  float feet = 1.0 - smoothstep(.08,.32,h);
  float torso = smoothstep(.04,.51,h);
  float side = sign(x);
  float stepSide = stride * side;
  vec3 joint = vec3(0.);
  if (kind < .5) {
    // A planted hind foot, swinging fist and delayed ink curl.
    float hand = smoothstep(.13,.27,x) * smoothstep(.12,.22,h);
    joint.x = feet * .046 * stepSide + torso * (.024*stride-.09*wind+.12*strike)
            + hand * .082 * strike;
    joint.y = feet * max(0.,stepSide)*.076 + torso*(.031*abs(stride)-.11*wind+.03*strike);
    joint.z = hand * .14 * strike;
  } else if (kind < 1.5) {
    // The four paws gather below the spines before the charge.
    float paw = sin(18.*x) * stride;
    joint.x = feet * .064 * paw + x*(.23*strike-.13*wind);
    joint.y = feet * .064*max(0.,paw) + torso*(.03*abs(stride)-.114*wind-.052*strike)
            + smoothstep(.19,.39,-x)*.047*stride;
  } else if (kind < 2.5) {
    // Hinge the corolla and three stamens above the central stem.
    float crown = smoothstep(.29,.65,h);
    float spread = .36*wind - .19*strike + .035*stride;
    joint.x = x*crown*spread + feet*.038*stride*sin(23.*x);
    joint.y = crown*(.05*wind-.13*strike-.33*abs(x)*spread)
            + feet*.056*max(0.,stride*sin(23.*x));
    joint.z = crown*abs(x)*spread;
  } else if (kind < 3.5) {
    // Keep the coil planted while the neck leads the lunge.
    joint.x = torso*(.065*stride*sin(h*8.) + h*(.27*strike-.22*wind));
    joint.y = torso*(.027*stride-.13*wind-.17*strike);
    joint.z = .05*torso*stride;
  } else if (kind < 4.5) {
    float openBud = gardenMotion.w;
    float fold = smoothstep(.045,.85,h);
    joint.x = x*.067*stride + side*fold*.36*openBud;
    joint.y = -h*.73*openBud + fold*.024*stride;
    joint.z = abs(x)*fold*openBud;
  } else {
    // The branch arms rise from a hunched stance, then spread in the air.
    float arm = smoothstep(.12,.36,abs(x))*smoothstep(.18,.35,h);
    joint.x = x*arm*(.21*strike-.19*wind) + torso*(.026*stride+.094*wind+.12*strike);
    joint.y = arm*(.16*strike+.085*stepSide-.08*wind) - h*.27*wind
            + feet*max(0.,stepSide)*.068;
    joint.z = arm*.14*strike;
  }
  transformed += vec3(joint.x*face,joint.y,joint.z);
  budCell = vec3(tile, kind == 4.0 ? gardenMotion.w : 0.);
`;

// A torn seam exposes the ground between the husks, including the eyes.
export const gardenSeam = `
  if (budCell.z > .01) {
    float seam = .49 + .053*sin(budCell.y*7.5-3.7) + .012*sin(budCell.y*41.);
    float edge = abs(budCell.x-seam);
    float gap = budCell.z * (.032 + .21*smoothstep(.18,.58,budCell.y));
    if (edge < gap) discard;
    if (edge < gap+.009) diffuseColor.rgb = vec3(.17,.022,.028);
  }
`;
