import * as THREE from "three";

/*
 * Shorter sums for graphics chips that share their memory with the rest of the machine, where
 * light took half the time of a frame. Paint, lamps and shadows stay where they are. The key
 * lamp is still worked out for every pixel, with its shadow and its shine; everything softer is
 * worked out at the corners and spread between them.
 */

/** The soft light at one corner: sky, back light, oil lamps and the room, without the key lamp. */
const CORNER_HEAD = /* glsl */ `
#ifdef STANDARD
	#if NUM_HEMI_LIGHTS > 0
		struct HemisphereLight { vec3 direction; vec3 skyColor; vec3 groundColor; };
		uniform HemisphereLight hemisphereLights[ NUM_HEMI_LIGHTS ];
	#endif
	#if NUM_DIR_LIGHTS > 1
		struct DirectionalLight { vec3 direction; vec3 color; };
		uniform DirectionalLight directionalLights[ NUM_DIR_LIGHTS ];
	#endif
	#if NUM_POINT_LIGHTS > 0
		struct PointLight { vec3 position; vec3 color; float distance; float decay; };
		uniform PointLight pointLights[ NUM_POINT_LIGHTS ];
	#endif
	#ifdef USE_ENVMAP
		uniform samplerCube envMap;
		uniform float envMapIntensity;
	#endif
	varying vec3 vSoft;
#endif
`;
const CORNER = /* glsl */ `
#ifdef STANDARD
	vec3 corner = normalize( transformedNormal );
	vSoft = vec3( 0.0 );
	#if NUM_HEMI_LIGHTS > 0
		HemisphereLight sky = hemisphereLights[ 0 ];
		vSoft += mix( sky.groundColor, sky.skyColor, 0.5 + 0.5 * dot( corner, sky.direction ) );
	#endif
	#if NUM_DIR_LIGHTS > 1
		vSoft += directionalLights[ 1 ].color * saturate( dot( corner, directionalLights[ 1 ].direction ) );
	#endif
	#if NUM_POINT_LIGHTS > 0
		PointLight lamp = pointLights[ 0 ];
		vec3 toLamp = lamp.position - mvPosition.xyz;
		float far = length( toLamp );
		float fade = pow( far, - lamp.decay ) * pow2( saturate( 1.0 - pow4( far / lamp.distance ) ) );
		vSoft += lamp.color * fade * saturate( dot( corner, toLamp / far ) );
	#endif
	#ifdef USE_ENVMAP
		vSoft += PI * envMapIntensity * textureLod( envMap, transformNormalByInverseViewMatrix( corner, viewMatrix ), 16.0 ).rgb;
	#endif
#endif
`;

/** The highlight is Karis' short form of the full one, hard to tell from it on painted wood. */
const PIXEL = /* glsl */ `
vec3 geometryNormal = normal;
vec3 geometryViewDir = normalize( vViewPosition );
vec3 paint = BRDF_Lambert( material.diffuseContribution );
vec3 keyDir = directionalLights[ 0 ].direction;
float facing = dot( geometryNormal, keyDir );
if ( facing > 0.0 ) {
	vec3 key = directionalLights[ 0 ].color * facing;
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
		if ( receiveShadow ) key *= getShadow( directionalShadowMap[ 0 ], directionalLightShadows[ 0 ].shadowMapSize, directionalLightShadows[ 0 ].shadowIntensity, directionalLightShadows[ 0 ].shadowBias, directionalLightShadows[ 0 ].shadowRadius, vDirectionalShadowCoord[ 0 ] );
	#endif
	vec3 halfway = normalize( keyDir + geometryViewDir );
	float a2 = pow4( material.roughness );
	float d = pow2( saturate( dot( geometryNormal, halfway ) ) ) * ( a2 - 1.0 ) + 1.0;
	float near = max( 0.1, pow2( saturate( dot( keyDir, halfway ) ) ) );
	float shine = RECIPROCAL_PI * a2 / ( 4.0 * d * d * near * ( material.roughness + 0.5 ) );
	reflectedLight.directSpecular = key * material.specularColorBlended * shine;
	reflectedLight.directDiffuse = key * paint;
}
reflectedLight.indirectDiffuse = vSoft * paint;
#ifdef USE_ENVMAP
	vec2 mirrored = textureLod( dfgLUT, vec2( material.roughness, saturate( dot( geometryNormal, geometryViewDir ) ) ), 0.0 ).rg;
	reflectedLight.indirectSpecular = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness ) * ( material.specularColorBlended * mirrored.x + mirrored.y );
#endif
`;

/** Four soft taps in a fixed square instead of five turned about by noise. */
const SHADOW = /* glsl */ `
				vec2 tap = 1.6 / shadowMapSize;
				shadow = 0.25 * (
					texture( shadowMap, vec3( shadowCoord.xy + tap * vec2( - 0.4, - 1.0 ), shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + tap * vec2( 1.0, - 0.4 ), shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + tap * vec2( 0.4, 1.0 ), shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + tap * vec2( - 1.0, 0.4 ), shadowCoord.z ) )
				);
`;

let done = false;

/** Has to run before the first shader is made. */
export function lightPlainly() {
  if (done) return;
  done = true;
  const chunks = THREE.ShaderChunk;
  const instead = (theirs: string, ours: string) =>
    `#ifdef STANDARD\n${ours}\n#else\n${theirs}\n#endif`;
  chunks.shadowmap_pars_vertex += CORNER_HEAD;
  chunks.shadowmap_vertex += CORNER;
  chunks.lights_physical_pars_fragment += "\nvarying vec3 vSoft;\n";
  chunks.lights_fragment_begin = instead(chunks.lights_fragment_begin, PIXEL);
  chunks.lights_fragment_maps = instead(chunks.lights_fragment_maps, "");
  chunks.lights_fragment_end = instead(chunks.lights_fragment_end, "");
  chunks.shadowmap_pars_fragment = chunks.shadowmap_pars_fragment.replace(
    /vec2 texelSize = vec2\( 1\.0 \)[\s\S]+?\) \* 0\.2;/,
    SHADOW,
  );
}
