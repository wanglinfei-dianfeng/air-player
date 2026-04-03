import { NextRequest, NextResponse } from 'next/server';
import { generateImage } from '@/lib/imageUtils';

// 航线风景图缓存（内存缓存，生产环境应使用Redis等）
const sceneryCache = new Map<string, string>();

export async function POST(request: NextRequest) {
  try {
    const { routes } = await request.json();

    if (!routes || !Array.isArray(routes)) {
      return NextResponse.json(
        { error: '缺少航线信息' },
        { status: 400 }
      );
    }

    const results: Record<string, string> = {};

    // 并行生成所有航线风景图
    const generatePromises = routes.map(async (route: {
      routeId: string;
      fromCity: string;
      toCity: string;
      fromCountry?: string;
      toCountry?: string;
      distance?: number;
    }) => {
      // 检查缓存
      if (sceneryCache.has(route.routeId)) {
        results[route.routeId] = sceneryCache.get(route.routeId)!;
        return;
      }

      // 生成风景描述
      const prompt = generateRouteSceneryPrompt(
        route.fromCity,
        route.toCity,
        route.fromCountry,
        route.toCountry,
        route.distance
      );

      try {
        const imageUrl = await generateImage(prompt, '2K');
        sceneryCache.set(route.routeId, imageUrl);
        results[route.routeId] = imageUrl;
      } catch (error) {
        console.error(`生成航线 ${route.routeId} 风景图失败:`, error);
      }
    });

    await Promise.all(generatePromises);

    return NextResponse.json({
      success: true,
      sceneries: results,
      cached: sceneryCache.size,
    });

  } catch (error) {
    console.error('批量生成风景图失败:', error);
    return NextResponse.json(
      { error: '生成图片失败' },
      { status: 500 }
    );
  }
}

// 根据航线信息生成风景描述
function generateRouteSceneryPrompt(
  fromCity: string,
  toCity: string,
  fromCountry?: string,
  toCountry?: string,
  distance?: number
): string {
  const isInternational = fromCountry && toCountry && fromCountry !== toCountry;
  const isLongHaul = distance && distance > 3000;

  // 国际航线或长途航线
  if (isInternational || isLongHaul) {
    const internationalScenery = [
      `Breathtaking aerial view of flight path from ${fromCity} to ${toCity}, spectacular clouds and sky at 35000 feet, golden hour sunlight, professional aviation photography, ultra realistic, 4K quality`,
      `Stunning view from airplane window over vast ocean, clouds below reflecting golden sunset light, serene and majestic, cinematic composition, high detail`,
      `Epic aerial journey view over snow-capped mountain ranges, pristine white peaks piercing through cloud layer, morning light, professional landscape photography`,
    ];
    return internationalScenery[Math.floor(Math.random() * internationalScenery.length)];
  }

  // 国内或短途航线
  const domesticScenery = [
    `Beautiful aerial view of flight from ${fromCity} to ${toCity}, fluffy white cumulus clouds against deep blue sky, soft sunlight, peaceful atmosphere, professional photography`,
    `Scenic airplane view over patchwork farmland and winding rivers, morning mist in valleys, warm golden light, high quality aerial photography`,
    `Aerial photography of coastline with turquoise waters meeting sandy beaches, gentle waves, clear blue sky, vacation paradise view, professional shot`,
    `Bird's eye view of dense green forest stretching to horizon, morning dew glistening, peaceful wilderness, ultra high definition`,
  ];

  return domesticScenery[Math.floor(Math.random() * domesticScenery.length)];
}

// 获取缓存的风景图
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const routeId = searchParams.get('routeId');

  if (routeId) {
    const imageUrl = sceneryCache.get(routeId);
    return NextResponse.json({
      success: !!imageUrl,
      imageUrl,
    });
  }

  return NextResponse.json({
    success: true,
    cached: Array.from(sceneryCache.entries()).map(([id, url]) => ({ id, url })),
  });
}
