'use client';

import { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { GameState, Aircraft, Route, Airport, getAirportMaxRoutes, AIRPORT_LEVEL_CONFIG } from '@/types/game';
import { AVAILABLE_AIRCRAFTS, INITIAL_AIRPORTS, INITIAL_ROUTES, calculateTicketPrice } from '@/constants/gameData';
import { CHINESE_CITIES, getCityTier, getCityUnlockCost, getCityBaseIncome, ChineseCity, getCityDistrictCount } from '@/constants/chinaCities';
import { getCityPinyinInitial, groupCitiesByPinyin, getActivePinyinLetters } from '@/utils/pinyin';
import { formatMoney } from '@/utils/formatMoney';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Check, ChevronRight, ChevronDown, MapPin, TrendingUp, Users, Search, X, SortAsc, Folder, FolderOpen } from 'lucide-react';
import { Input } from '@/components/ui/input';

interface ShopPanelProps {
  gameState: GameState;
  isOpen: boolean;
  onClose: () => void;
  onBuyAircraft: (aircraftId: string, airportId: string) => void;
  onUnlockAirport: (airportId: string) => void;
  onUnlockRoute: (routeId: string, routeData?: Partial<Route>) => void;
  onBuildCustomAirport?: (cityId: string, customName?: string) => void;
  onUpgradeAirport?: (airportId: string) => void;
  onAirportClick?: (airportId: string) => void; // 新增：点击已解锁机场查看详情
  onShowRouteWarning?: (message: string) => void; // 新增：显示航线解锁提示
  defaultTab?: 'airports' | 'routes' | 'aircraft'; // 新增：默认显示的tab
  onToggleAirportNameDisplay?: (airportId: string) => void; // 新增：切换机场名称显示
}

// 机场命名弹窗组件
function AirportNamingDialog({
  isOpen,
  city,
  existingAirportsInCity,
  onClose,
  onConfirm,
}: {
  isOpen: boolean;
  city: ChineseCity | null;
  existingAirportsInCity: number; // 该城市已有的机场数量
  onClose: () => void;
  onConfirm: (cityId: string, customName: string) => void;
}) {
  const [airportName, setAirportName] = useState('');
  
  useEffect(() => {
    if (city) {
      // 根据已有机场数量计算默认名称
      // 第一个机场：城市名机场
      // 后续机场：城市名+编号（如"宝鸡2"）
      const defaultName = existingAirportsInCity === 0 
        ? `${city.name}机场`
        : `${city.name}${existingAirportsInCity + 1}`;
      setAirportName(defaultName);
    }
  }, [city, existingAirportsInCity]);

  const handleConfirm = () => {
    if (city) {
      onConfirm(city.id, airportName || `${city.name}机场`);
      onClose();
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md p-0 overflow-hidden" onPointerDownOutside={(e) => e.preventDefault()}>
        <div className="bg-gradient-to-r from-green-500 to-teal-500 p-4 text-white">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg">
              <span className="text-2xl">🛫</span>
              <div>
                <span>建设新机场</span>
                <p className="text-sm text-white/80 font-normal">{city?.province} · {city?.name}</p>
              </div>
            </DialogTitle>
            <DialogDescription className="sr-only">
              在 {city?.province} {city?.name} 建设新机场
            </DialogDescription>
          </DialogHeader>
        </div>
        
        <div className="p-4">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            机场名称
          </label>
          <Input
            value={airportName}
            onChange={(e) => setAirportName(e.target.value)}
            placeholder={`${city?.name}机场`}
            className="w-full"
            autoFocus
            onKeyDown={(e) => e.key === 'Enter' && handleConfirm()}
          />
          <p className="text-xs text-gray-500 mt-2">
            💡 提示：您可以在城市名后添加自定义文字，如"{city?.name}东湖机场"
          </p>
          
          <div className="mt-4 p-3 bg-gray-50 rounded-lg">
            <div className="flex items-center justify-between text-sm">
              <span className="text-gray-600">建设费用</span>
              <span className="text-orange-600 font-bold">{city ? getCityUnlockCost(city).toLocaleString() : 0} 💰</span>
            </div>
            <div className="flex items-center justify-between text-sm mt-1">
              <span className="text-gray-600">基础收入</span>
              <span className="text-green-600">+{city ? getCityBaseIncome(city) : 0}/秒</span>
            </div>
          </div>
        </div>
        
        <div className="flex gap-2 p-4 pt-0">
          <Button
            variant="outline"
            className="flex-1"
            onClick={onClose}
          >
            取消
          </Button>
          <Button
            className="flex-1 bg-gradient-to-r from-green-500 to-teal-500 text-white"
            onClick={handleConfirm}
          >
            确认建设
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function ShopPanel({
  gameState,
  isOpen,
  onClose,
  onBuyAircraft,
  onUnlockAirport,
  onUnlockRoute,
  onBuildCustomAirport,
  onUpgradeAirport,
  onAirportClick,
  onShowRouteWarning,
  defaultTab = 'airports',
  onToggleAirportNameDisplay,
}: ShopPanelProps) {
  const [activeTab, setActiveTab] = useState(defaultTab);
  const [selectedAircraft, setSelectedAircraft] = useState<string | null>(null);
  const [selectedAirportForAircraft, setSelectedAirportForAircraft] = useState<string | null>(null);
  const [showChineseCities, setShowChineseCities] = useState(false);
  
  // 当面板打开或defaultTab变化时，更新activeTab
  useEffect(() => {
    if (isOpen) {
      setActiveTab(defaultTab);
    }
  }, [isOpen, defaultTab]);
  
  // 机场命名弹窗状态
  const [showNamingDialog, setShowNamingDialog] = useState(false);
  const [selectedCity, setSelectedCity] = useState<ChineseCity | null>(null);
  const [citySearchTerm, setCitySearchTerm] = useState('');
  const [selectedProvince, setSelectedProvince] = useState<string>('all');
  const [selectedTier, setSelectedTier] = useState<string>('all');
  const [selectedLetter, setSelectedLetter] = useState<string>('all'); // A-Z索引选中字母（建设新机场）
  const cityListRef = useRef<HTMLDivElement>(null);
  
  // 已解锁机场字母索引状态
  const [selectedAirportLetter, setSelectedAirportLetter] = useState<string>('all');
  const unlockedAirportListRef = useRef<HTMLDivElement>(null);
  
  // 航线字母索引状态
  const [selectedRouteLetter, setSelectedRouteLetter] = useState<string>('all');
  const routeListRef = useRef<HTMLDivElement>(null);
  
  // 折叠状态
  const [isUnlockedAirportsCollapsed, setIsUnlockedAirportsCollapsed] = useState(false);
  const [isLockedAirportsCollapsed, setIsLockedAirportsCollapsed] = useState(false);
  const [isCustomCityAirportsCollapsed, setIsCustomCityAirportsCollapsed] = useState(true); // 默认折叠

  // 获取所有省份列表
  const provinces = useMemo(() => {
    return [...new Set(CHINESE_CITIES.map(c => c.province))].sort();
  }, []);

  // 过滤和排序城市列表（按拼音首字母排序）
  const filteredCities = useMemo(() => {
    // 预设机场ID列表
    const presetAirportIds = [
      'airport-bjs', 'airport-pvg', 'airport-can', 'airport-szx', 'airport-ctu',
      'airport-ckg', 'airport-wuh', 'airport-kmg', 'airport-xiy', 'airport-hgh',
      'airport-nkg', 'airport-tao', 'airport-dlc', 'airport-she', 'airport-syw',
      'airport-xmn', 'airport-csx', 'airport-hak', 'airport-tsn', 'airport-hrb',
      'airport-cgq', 'airport-urc', 'airport-lhw', 'airport-xnn', 'airport-inc',
      'airport-het', 'airport-lxa'
    ];
    
    return CHINESE_CITIES.filter(city => {
      // 检查该城市是否有预设机场且未解锁
      const cityPresetAirport = gameState.airports.find(a => 
        a.city === city.name && presetAirportIds.includes(a.id)
      );
      
      // 如果有预设机场但未解锁，不允许在该城市建设新机场
      if (cityPresetAirport && !cityPresetAirport.unlocked) {
        return false;
      }
      
      // 计算该城市已有的机场数量（包含已解锁和预设机场）
      const cityAirportCount = gameState.airports.filter(a => a.city === city.name && a.unlocked).length;
      
      // 获取该城市的县区数量限制
      const maxDistricts = getCityDistrictCount(city.name);
      
      // 每个城市最多建设县区数量的机场
      if (cityAirportCount >= maxDistricts) return false;

      // 搜索过滤（支持城市名、省份名）
      const searchLower = citySearchTerm.toLowerCase();
      const matchesSearch = citySearchTerm === '' || 
        city.name.includes(citySearchTerm) || 
        city.province.includes(citySearchTerm) ||
        city.name.toLowerCase().includes(searchLower);

      // 省份过滤
      const matchesProvince = selectedProvince === 'all' || city.province === selectedProvince;

      // 等级过滤
      const tier = getCityTier(city);
      const matchesTier = selectedTier === 'all' || tier === selectedTier;

      // 字母过滤
      const cityInitial = getCityPinyinInitial(city.name);
      const matchesLetter = selectedLetter === 'all' || cityInitial === selectedLetter;

      return matchesSearch && matchesProvince && matchesTier && matchesLetter;
    }).sort((a, b) => {
      // 默认按拼音首字母排序
      const initialA = getCityPinyinInitial(a.name);
      const initialB = getCityPinyinInitial(b.name);
      if (initialA !== initialB) {
        return initialA.localeCompare(initialB);
      }
      // 同一字母按城市名拼音排序
      return a.name.localeCompare(b.name, 'zh-CN');
    });
  }, [gameState.airports, citySearchTerm, selectedProvince, selectedTier, selectedLetter]);

  // 按字母分组的城市
  const groupedCities = useMemo(() => {
    return groupCitiesByPinyin(filteredCities);
  }, [filteredCities]);

  // 获取有数据的字母列表
  const activeLetters = useMemo(() => {
    return getActivePinyinLetters(filteredCities);
  }, [filteredCities]);

  // 滚动到指定字母位置
  const scrollToLetter = useCallback((letter: string) => {
    setSelectedLetter(letter);
    const element = document.getElementById(`city-letter-${letter}`);
    if (element && cityListRef.current) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  // 处理机场命名确认
  const handleNamingConfirm = useCallback((cityId: string, customName: string) => {
    onBuildCustomAirport?.(cityId, customName);
  }, [onBuildCustomAirport]);
  
  // 打开机场命名弹窗
  const handleOpenNamingDialog = useCallback((city: ChineseCity) => {
    setSelectedCity(city);
    setShowNamingDialog(true);
  }, []);

  // 统计已解锁的数量
  const unlockedAirportsCount = useMemo(() => {
    return gameState.airports.filter(a => a.unlocked).length;
  }, [gameState.airports]);

  // 统计可建设的城市数量（包括可继续建设的城市）
  const buildableCitiesCount = useMemo(() => {
    return CHINESE_CITIES.filter(city => {
      const cityAirportCount = gameState.airports.filter(a => a.city === city.name && a.unlocked).length;
      return cityAirportCount < 10; // 每个城市最多10个机场
    }).length;
  }, [gameState.airports]);

  const unlockedRoutesCount = useMemo(() => {
    return gameState.routes.filter(r => r.unlocked).length;
  }, [gameState.routes]);

  // 未解锁的机场
  const lockedAirports = useMemo(() => {
    return INITIAL_AIRPORTS.filter((airport) => !airport.unlocked).sort((a, b) => {
      // 按等级排序
      const tierOrder = { hub: 0, trunk: 1, regional: 2 };
      const orderA = tierOrder[a.tier || 'regional'] || 2;
      const orderB = tierOrder[b.tier || 'regional'] || 2;
      return orderA - orderB;
    });
  }, [gameState.airports]);

  // 已解锁的机场（包括预设和用户自建）- 按拼音首字母排序
  const unlockedAirportsList = useMemo(() => {
    return gameState.airports
      .filter(a => a.unlocked)
      .sort((a, b) => {
        // 按拼音首字母排序
        const initialA = getCityPinyinInitial(a.city);
        const initialB = getCityPinyinInitial(b.city);
        if (initialA !== initialB) {
          return initialA.localeCompare(initialB);
        }
        // 同一字母按城市名拼音排序
        return a.city.localeCompare(b.city, 'zh-CN');
      });
  }, [gameState.airports]);

  // 已解锁机场按字母分组
  const groupedUnlockedAirports = useMemo(() => {
    const grouped = new Map<string, typeof unlockedAirportsList>();
    
    unlockedAirportsList.forEach(airport => {
      const initial = getCityPinyinInitial(airport.city);
      if (!grouped.has(initial)) {
        grouped.set(initial, []);
      }
      grouped.get(initial)!.push(airport);
    });
    
    return grouped;
  }, [unlockedAirportsList]);

  // 已解锁机场有数据的字母列表
  const activeAirportLetters = useMemo(() => {
    return Array.from(groupedUnlockedAirports.keys()).sort();
  }, [groupedUnlockedAirports]);

  // 过滤后的已解锁机场（根据选中字母）
  const filteredUnlockedAirports = useMemo(() => {
    if (selectedAirportLetter === 'all') {
      return unlockedAirportsList;
    }
    return unlockedAirportsList.filter(a => getCityPinyinInitial(a.city) === selectedAirportLetter);
  }, [unlockedAirportsList, selectedAirportLetter]);

  // 滚动到指定已解锁机场字母位置
  const scrollToAirportLetter = useCallback((letter: string) => {
    setSelectedAirportLetter(letter);
    const element = document.getElementById(`unlocked-airport-letter-${letter}`);
    if (element && unlockedAirportListRef.current) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  // 所有机场（包含已解锁和未解锁）
  const allAirports = useMemo(() => {
    return INITIAL_AIRPORTS.sort((a, b) => {
      // 已解锁的排在前面
      const aUnlocked = gameState.airports.find(ap => ap.id === a.id)?.unlocked || false;
      const bUnlocked = gameState.airports.find(ap => ap.id === b.id)?.unlocked || false;
      if (aUnlocked !== bUnlocked) return aUnlocked ? -1 : 1;
      
      // 按等级排序
      const tierOrder = { hub: 0, trunk: 1, regional: 2 };
      const orderA = tierOrder[a.tier || 'regional'] || 2;
      const orderB = tierOrder[b.tier || 'regional'] || 2;
      return orderA - orderB;
    });
  }, [gameState.airports]);

  // 计算两点间的距离（Haversine公式）
  const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
    const R = 6371; // 地球半径（公里）
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return Math.round(R * c);
  };

  // 获取机场的经纬度
  const getAirportCoords = (airport: Airport): { lat: number; lng: number } => {
    // 预设机场坐标
    const coords: Record<string, { lat: number; lng: number }> = {
      'airport-bjs': { lat: 40.08, lng: 116.58 },  // 北京首都
      'airport-pvg': { lat: 31.14, lng: 121.81 },  // 上海浦东
      'airport-can': { lat: 23.39, lng: 113.30 },  // 广州白云
      'airport-szx': { lat: 22.64, lng: 113.81 },  // 深圳宝安
      'airport-ctu': { lat: 30.58, lng: 103.95 },  // 成都双流
      'airport-ckg': { lat: 29.72, lng: 106.64 },  // 重庆江北
      'airport-wuh': { lat: 30.78, lng: 114.21 },  // 武汉天河
      'airport-kmg': { lat: 25.10, lng: 102.93 },  // 昆明长水
      'airport-xiy': { lat: 34.44, lng: 108.75 },  // 西安咸阳
      'airport-hgh': { lat: 30.23, lng: 120.43 },  // 杭州萧山
    };
    
    if (coords[airport.id]) {
      return coords[airport.id];
    }
    
    // 用户自建机场使用存储的坐标
    return {
      lat: airport.latitude || 35,
      lng: airport.longitude || 105
    };
  };

  // 统计机场当前已运营的航线数量
  const getAirportRouteCount = (airportId: string): number => {
    return gameState.routes.filter(r => 
      r.unlocked && r.aircraftId && (r.fromAirportId === airportId || r.toAirportId === airportId)
    ).length;
  };

  // 动态生成所有可能的航线（已解锁机场之间）
  const allRoutes = useMemo(() => {
    const unlockedAirports = gameState.airports.filter(a => a.unlocked);
    if (unlockedAirports.length < 2) return [];
    
    const routes: Route[] = [];
    const existingRouteIds = new Set(gameState.routes.map(r => r.id));
    
    // 生成所有机场对的航线（避免重复，A-B和B-A算同一条）
    for (let i = 0; i < unlockedAirports.length; i++) {
      for (let j = i + 1; j < unlockedAirports.length; j++) {
        const airportA = unlockedAirports[i];
        const airportB = unlockedAirports[j];
        
        // 跳过同一城市的机场（同一城市的机场之间不通航线）
        if (airportA.city === airportB.city) {
          continue;
        }
        
        // 计算距离
        const coordsA = getAirportCoords(airportA);
        const coordsB = getAirportCoords(airportB);
        const distance = calculateDistance(coordsA.lat, coordsA.lng, coordsB.lat, coordsB.lng);
        
        // 国内城市距离小于100公里不能设置航线
        const isBothDomestic = (airportA.country === 'CN' || !airportA.country) && 
                               (airportB.country === 'CN' || !airportB.country);
        if (isBothDomestic && distance < 100) {
          continue;
        }
        
        // 生成航线ID（按字母顺序排序确保唯一性）
        const routeId = `route-${[airportA.id, airportB.id].sort().join('-')}`;
        
        // 检查是否已存在该航线
        const existingRoute = gameState.routes.find(r => r.id === routeId);
        
        if (existingRoute) {
          routes.push(existingRoute);
        } else {
          // 创建新航线
          routes.push({
            id: routeId,
            fromAirportId: airportA.id,
            toAirportId: airportB.id,
            distance,
            status: 'available',
            passengerPrice: calculateTicketPrice(distance),
            ticketPrice: calculateTicketPrice(distance),
            cargoPrice: Math.floor(distance * 0.01),
            capacity: 150,
            // 航线解锁价格与距离强相关：基础价格 + 票价的一定比例
            unlockCost: Math.max(100, Math.floor(calculateTicketPrice(distance) * 0.5)),
            unlocked: false,
            bidirectional: true,
          });
        }
      }
    }
    
    return routes.sort((a, b) => {
      // 已解锁的排在前面
      const aUnlocked = gameState.routes.find(r => r.id === a.id)?.unlocked || false;
      const bUnlocked = gameState.routes.find(r => r.id === b.id)?.unlocked || false;
      if (aUnlocked !== bUnlocked) return aUnlocked ? -1 : 1;
      return 0;
    });
  }, [gameState.routes, gameState.airports]);

  // 航线展示信息类型
  interface RouteDisplayItem {
    route: Route;
    isFromCurrentLetter: boolean; // 当前字母对应的是否是起点城市（true=起点，false=终点）
  }

  // 航线按城市名分组（每条航线在起点和终点两个城市的字母下都显示）
  const groupedRoutes = useMemo(() => {
    const grouped = new Map<string, RouteDisplayItem[]>();
    
    allRoutes.forEach(route => {
      const fromAirport = gameState.airports.find(a => a.id === route.fromAirportId);
      const toAirport = gameState.airports.find(a => a.id === route.toAirportId);
      if (!fromAirport || !toAirport) return;
      
      // 获取起点和终点城市的字母
      const fromInitial = getCityPinyinInitial(fromAirport.city);
      const toInitial = getCityPinyinInitial(toAirport.city);
      
      // 在起点城市的字母下添加该航线（作为起点显示）
      if (!grouped.has(fromInitial)) {
        grouped.set(fromInitial, []);
      }
      grouped.get(fromInitial)!.push({
        route,
        isFromCurrentLetter: true, // 当前字母是起点城市
      });
      
      // 在终点城市的字母下也添加该航线（作为终点显示）
      // 注意：如果起点和终点在同一个字母下，只添加一次
      if (toInitial !== fromInitial) {
        if (!grouped.has(toInitial)) {
          grouped.set(toInitial, []);
        }
        grouped.get(toInitial)!.push({
          route,
          isFromCurrentLetter: false, // 当前字母是终点城市
        });
      }
    });
    
    // 对每个分组内的航线按对方城市排序
    grouped.forEach((routeItems, _letter) => {
      routeItems.sort((a, b) => {
        // 获取对方城市（如果是起点则取终点，如果是终点则取起点）
        const getOtherCity = (item: RouteDisplayItem): string => {
          const fromAirport = gameState.airports.find(ap => ap.id === item.route.fromAirportId);
          const toAirport = gameState.airports.find(ap => ap.id === item.route.toAirportId);
          if (!fromAirport || !toAirport) return '';
          return item.isFromCurrentLetter ? toAirport.city : fromAirport.city;
        };
        return getOtherCity(a).localeCompare(getOtherCity(b), 'zh-CN');
      });
    });
    
    return grouped;
  }, [allRoutes, gameState.airports]);

  // 航线有数据的字母列表
  const activeRouteLetters = useMemo(() => {
    return Array.from(groupedRoutes.keys()).sort();
  }, [groupedRoutes]);

  // 过滤后的航线（根据选中字母）
  const filteredRoutes = useMemo(() => {
    if (selectedRouteLetter === 'all') {
      return allRoutes;
    }
    return allRoutes.filter(route => {
      const fromAirport = gameState.airports.find(a => a.id === route.fromAirportId);
      if (!fromAirport) return false;
      return getCityPinyinInitial(fromAirport.city) === selectedRouteLetter;
    });
  }, [allRoutes, selectedRouteLetter, gameState.airports]);

  // 滚动到指定航线字母位置
  const scrollToRouteLetter = useCallback((letter: string) => {
    setSelectedRouteLetter(letter);
    const element = document.getElementById(`route-letter-${letter}`);
    if (element && routeListRef.current) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const getTierBadge = (tier?: string) => {
    switch (tier) {
      case 'hub':
        return <span className="bg-yellow-100 text-yellow-800 text-xs font-bold px-2 py-0.5 rounded-full">🌟 枢纽</span>;
      case 'trunk':
        return <span className="bg-blue-100 text-blue-800 text-xs font-bold px-2 py-0.5 rounded-full">✈️ 干线</span>;
      case 'regional':
        return <span className="bg-gray-100 text-gray-800 text-xs font-bold px-2 py-0.5 rounded-full">🛩️ 支线</span>;
      default:
        return null;
    }
  };

  const getCountryFlag = (countryCode: string): string => {
    const flags: Record<string, string> = {
      'CN': '🇨🇳', 'JP': '🇯🇵', 'KR': '🇰🇷', 'SG': '🇸🇬', 'HK': '🇭🇰',
      'TW': '🇹🇼', 'TH': '🇹🇭', 'MY': '🇲🇾', 'IN': '🇮🇳', 'AE': '🇦🇪',
      'SA': '🇸🇦', 'GB': '🇬🇧', 'FR': '🇫🇷', 'DE': '🇩🇪', 'NL': '🇳🇱',
      'ES': '🇪🇸', 'IT': '🇮🇹', 'RU': '🇷🇺', 'US': '🇺🇸', 'CA': '🇨🇦',
      'AU': '🇦🇺', 'NZ': '🇳🇿', 'BR': '🇧🇷', 'AR': '🇦🇷', 'ZA': '🇿🇦',
      'EG': '🇪🇬', 'TR': '🇹🇷', 'CH': '🇨🇭', 'AT': '🇦🇹', 'GR': '🇬🇷',
      'PT': '🇵🇹', 'DK': '🇩🇰', 'SE': '🇸🇪', 'FI': '🇫🇮', 'PH': '🇵🇭',
      'ID': '🇮🇩', 'VN': '🇻🇳', 'MM': '🇲🇲', 'MX': '🇲🇽', 'PE': '🇵🇪',
      'CL': '🇨🇱',
    };
    return flags[countryCode] || '🌍';
  };

  // 购买飞机
  const handleBuyAircraft = () => {
    if (selectedAircraft && selectedAirportForAircraft) {
      onBuyAircraft(selectedAircraft, selectedAirportForAircraft);
      setSelectedAircraft(null);
      setSelectedAirportForAircraft(null);
    }
  };

  return (
    <>
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-5xl w-[95vw] max-h-[90vh] p-0 gap-0">
        {/* 头部 */}
        <div className="bg-gradient-to-r from-purple-600 to-pink-600 text-white p-3 md:p-4">
          <DialogHeader>
            <div className="flex items-center justify-between">
              <div>
                <DialogTitle className="text-lg md:text-xl font-bold flex items-center gap-2">
                  <span className="text-xl md:text-2xl">🛒</span>
                  航空商店
                </DialogTitle>
                <DialogDescription className="sr-only">
                  航空商店，购买飞机、解锁机场和航线
                </DialogDescription>
                <p className="text-purple-200 mt-1 text-xs md:text-sm">购买飞机、解锁机场和航线</p>
              </div>
              <div className="text-right">
                <div className="text-base md:text-lg font-bold">💰 {formatMoney(gameState.money)}</div>
                <div className="text-purple-200 text-xs">可用余额</div>
              </div>
            </div>
          </DialogHeader>
        </div>

        {/* 标签导航 */}
        <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as 'airports' | 'routes' | 'aircraft')} className="flex-1">
          <TabsList className="grid grid-cols-3 p-1 m-1 md:m-2 h-auto">
            <TabsTrigger value="airports" className="text-xs md:text-sm px-2 py-1.5">
              ✈️ <span className="hidden sm:inline">解锁</span>机场
              {lockedAirports.length > 0 && (
                <span className="ml-1 bg-red-500 text-white text-xs px-1 rounded-full">
                  {lockedAirports.length}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger value="routes" className="text-xs md:text-sm px-2 py-1.5">
              🔗 <span className="hidden sm:inline">解锁</span>航线
              {unlockedRoutesCount < allRoutes.length && (
                <span className="ml-1 bg-red-500 text-white text-xs px-1 rounded-full">
                  {allRoutes.length - unlockedRoutesCount}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger value="aircraft" className="text-xs md:text-sm px-2 py-1.5">
              🛫 <span className="hidden sm:inline">购买</span>飞机
            </TabsTrigger>
          </TabsList>

          <ScrollArea className="h-[45vh] md:h-[500px]">
            {/* 解锁机场 */}
            <TabsContent value="airports" className="p-2 md:p-4">
              <div className="mb-3 text-sm text-gray-600">
                已解锁: {unlockedAirportsCount} 个机场
              </div>
              
              {!showChineseCities ? (
                <>
                  {/* 已解锁机场区域 - 折叠文件夹 */}
                  {unlockedAirportsList.length > 0 && (
                    <div className="mb-4">
                      {/* 文件夹标题 - 可点击折叠/展开 */}
                      <div 
                        className="flex items-center gap-2 px-3 py-2 bg-gradient-to-r from-blue-50 to-blue-100 rounded-lg border-2 border-blue-300 cursor-pointer hover:from-blue-100 hover:to-blue-150 transition-all shadow-sm"
                        onClick={() => setIsUnlockedAirportsCollapsed(!isUnlockedAirportsCollapsed)}
                      >
                        {isUnlockedAirportsCollapsed ? (
                          <Folder className="w-5 h-5 text-blue-500" />
                        ) : (
                          <FolderOpen className="w-5 h-5 text-blue-500" />
                        )}
                        {isUnlockedAirportsCollapsed ? (
                          <ChevronRight className="w-4 h-4 text-blue-500" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-blue-500" />
                        )}
                        <span className="text-sm font-bold text-blue-700">已解锁机场</span>
                        <span className="text-xs text-blue-500 font-medium">({unlockedAirportsList.length}个)</span>
                        <Check className="w-4 h-4 text-green-500 ml-auto" />
                      </div>
                      
                      {/* 展开内容 */}
                      {!isUnlockedAirportsCollapsed && (
                        <div className="mt-2">
                          {/* 带字母索引的布局 */}
                          <div className="flex gap-2">
                            {/* A-Z 索引侧边栏 */}
                            <div className="w-8 shrink-0 flex flex-col items-center py-1 bg-green-50 rounded-lg overflow-y-auto max-h-[300px]">
                              <button
                                className={`w-6 h-5 text-xs font-medium rounded transition-colors ${
                                  selectedAirportLetter === 'all' ? 'bg-green-500 text-white' : 'hover:bg-gray-200'
                                }`}
                                onClick={() => setSelectedAirportLetter('all')}
                              >
                                全
                              </button>
                              <div className="w-4 h-px bg-gray-300 my-1" />
                              {'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((letter) => {
                                const isActive = activeAirportLetters.includes(letter);
                                return (
                                  <button
                                    key={letter}
                                    className={`w-6 h-5 text-xs font-medium rounded transition-colors ${
                                      selectedAirportLetter === letter
                                        ? 'bg-green-500 text-white'
                                        : isActive
                                          ? 'hover:bg-gray-200 text-gray-700'
                                          : 'text-gray-300 cursor-not-allowed'
                                    }`}
                                    onClick={() => isActive && scrollToAirportLetter(letter)}
                                    disabled={!isActive}
                                  >
                                    {letter}
                                  </button>
                                );
                              })}
                            </div>

                            {/* 机场列表区域 */}
                            <div className="flex-1 space-y-2" ref={unlockedAirportListRef}>
                          {filteredUnlockedAirports.length === 0 ? (
                            <div className="text-center py-8 text-gray-500">
                              <div className="text-4xl mb-2">🔍</div>
                              <div>没有找到符合条件的机场</div>
                            </div>
                          ) : (
                            /* 按字母分组显示机场 */
                            Array.from(groupedUnlockedAirports.entries())
                              .filter(([letter]) => selectedAirportLetter === 'all' || letter === selectedAirportLetter)
                              .sort(([a], [b]) => a.localeCompare(b))
                              .map(([letter, airports]) => (
                                <div key={letter} id={`unlocked-airport-letter-${letter}`}>
                                  {/* 字母标题 */}
                                  <div className="sticky top-0 bg-gradient-to-r from-green-50 to-emerald-50 px-3 py-1.5 rounded-t-lg border-b border-green-200 z-10">
                                    <span className="text-sm font-bold text-green-600">{letter}</span>
                                    <span className="text-xs text-gray-500 ml-2">({airports.length}个机场)</span>
                                  </div>
                                  {/* 机场列表 */}
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-2">
                                    {airports.map((airport) => {
                                      const terminalCount = airport.terminals?.length || 0;
                                      const maxRoutes = getAirportMaxRoutes(airport.level || 1, terminalCount);
                                      const currentRoutes = gameState.routes.filter(r => 
                                        r.unlocked && r.aircraftId && (r.fromAirportId === airport.id || r.toAirportId === airport.id)
                                      ).length;
                                      const showNameOnMap = airport.showNameOnMap;

                                      return (
                                        <div
                                          key={airport.id}
                                          className="rounded-lg p-3 border border-green-300 bg-green-50 shadow-sm transition-all cursor-pointer hover:shadow-lg"
                                          onClick={() => {
                                            if (onAirportClick) {
                                              onAirportClick(airport.id);
                                              onClose();
                                            }
                                          }}
                                        >
                                          <div className="flex items-start gap-2">
                                            <span className="text-2xl">
                                              {airport.isSuperHub ? '⭐' : airport.tier === 'hub' ? '🌟' : airport.tier === 'trunk' ? '✈️' : '🛩️'}
                                            </span>
                                            <div className="flex-1 min-w-0">
                                              <div className="flex items-center gap-2">
                                                <div className="font-medium text-sm truncate">{airport.city}</div>
                                                {getTierBadge(airport.tier)}
                                                <span className="bg-green-100 text-green-800 text-xs font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                                                  <Check className="w-3 h-3" /> Lv.{airport.level || 1}
                                                </span>
                                              </div>
                                              <div className="text-xs text-gray-500 mt-0.5 truncate">{airport.name}</div>
                                              <div className="flex items-center gap-1 text-xs mt-1">
                                                <span>{getCountryFlag(airport.country || 'CN')}</span>
                                                <span className="text-gray-600">{airport.country}</span>
                                              </div>
                                              <div className="text-xs text-green-600 mt-1">
                                                基础收入: +{airport.baseIncome || 0}/秒
                                              </div>
                                              <div className="text-xs text-blue-600 mt-0.5">
                                                航线: {currentRoutes}/{maxRoutes}
                                              </div>
                                            </div>
                                          </div>
                                          <div className="mt-3 flex gap-2">
                                            {onUpgradeAirport && (airport.level || 1) < 5 && (
                                              <Button
                                                size="sm"
                                                variant="outline"
                                                className="flex-1 text-xs"
                                                onClick={(e) => {
                                                  e.stopPropagation();
                                                  onUpgradeAirport(airport.id);
                                                }}
                                                disabled={gameState.money < (AIRPORT_LEVEL_CONFIG[airport.level as keyof typeof AIRPORT_LEVEL_CONFIG]?.upgradeCost || 1000)}
                                              >
                                                升级 Lv.{(airport.level || 1) + 1} ({AIRPORT_LEVEL_CONFIG[airport.level as keyof typeof AIRPORT_LEVEL_CONFIG]?.upgradeCost || 1000}💰)
                                              </Button>
                                            )}
                                            {onToggleAirportNameDisplay && (
                                              <Button
                                                size="sm"
                                                variant={showNameOnMap ? "default" : "outline"}
                                                className={`text-xs ${showNameOnMap ? 'bg-blue-500 hover:bg-blue-600 text-white' : ''}`}
                                                onClick={(e) => {
                                                  e.stopPropagation();
                                                  onToggleAirportNameDisplay(airport.id);
                                                }}
                                                title={showNameOnMap ? '地图上显示名称：开' : '地图上显示名称：关'}
                                              >
                                                {showNameOnMap ? '🏷️ 已显示' : '🏷️ 已隐藏'}
                                              </Button>
                                            )}
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              ))
                          )}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* 未解锁机场区域 - 折叠文件夹 */}
                  {allAirports.filter(a => !gameState.airports.find(ap => ap.id === a.id)?.unlocked).length > 0 && (
                    <div>
                      {/* 文件夹标题 - 可点击折叠/展开 */}
                      <div 
                        className="flex items-center gap-2 px-3 py-2 bg-gradient-to-r from-gray-50 to-gray-100 rounded-lg border-2 border-blue-300 cursor-pointer hover:from-gray-100 hover:to-gray-150 transition-all shadow-sm"
                        onClick={() => setIsLockedAirportsCollapsed(!isLockedAirportsCollapsed)}
                      >
                        {isLockedAirportsCollapsed ? (
                          <Folder className="w-5 h-5 text-blue-500" />
                        ) : (
                          <FolderOpen className="w-5 h-5 text-blue-500" />
                        )}
                        {isLockedAirportsCollapsed ? (
                          <ChevronRight className="w-4 h-4 text-blue-500" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-blue-500" />
                        )}
                        <span className="text-sm font-bold text-gray-700">未解锁机场</span>
                        <span className="text-xs text-gray-500 font-medium">({allAirports.filter(a => !gameState.airports.find(ap => ap.id === a.id)?.unlocked).length}个)</span>
                        <span className="text-xs text-blue-500 ml-auto">点击展开</span>
                      </div>
                      
                      {/* 展开内容 */}
                      {!isLockedAirportsCollapsed && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 md:gap-3 mt-2">
                          {allAirports.filter(a => !gameState.airports.find(ap => ap.id === a.id)?.unlocked).map((airport) => {
                            const canUnlock = gameState.money >= airport.unlockCost;
                            const airportData = gameState.airports.find(ap => ap.id === airport.id);

                            return (
                              <div
                                key={airport.id}
                                className="rounded-lg p-3 border shadow-sm transition-all bg-white hover:shadow-md"
                              >
                                <div className="flex items-start gap-2">
                                  <span className="text-2xl">
                                    {airport.isSuperHub ? '⭐' : airport.tier === 'hub' ? '🌟' : airport.tier === 'trunk' ? '✈️' : '🛩️'}
                                  </span>
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2">
                                      <div className="font-medium text-sm truncate">{airport.city}</div>
                                      {getTierBadge(airport.tier)}
                                    </div>
                                    <div className="text-xs text-gray-500 mt-0.5 truncate">{airport.name}</div>
                                    <div className="flex items-center gap-1 text-xs mt-1">
                                      <span>{getCountryFlag(airport.country || 'CN')}</span>
                                      <span className="text-gray-600">{airport.country}</span>
                                    </div>
                                    <div className="text-xs text-green-600 mt-1">
                                      基础收入: +{airportData?.baseIncome || airport.baseIncome || 0}/秒
                                    </div>
                                  </div>
                                </div>
                                <Button
                                  size="sm"
                                  className="w-full mt-3 bg-gradient-to-r from-blue-500 to-indigo-500 text-white text-xs"
                                  onClick={() => onUnlockAirport(airport.id)}
                                  disabled={!canUnlock}
                                >
                                  {canUnlock ? `${formatMoney(airport.unlockCost)} 解锁` : '金币不足'}
                                </Button>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* 自建城市机场区域 - 折叠文件夹 */}
                  <div>
                    {/* 文件夹标题 - 可点击折叠/展开 */}
                    <div 
                      className="flex items-center gap-2 px-3 py-2 bg-gradient-to-r from-purple-50 to-purple-100 rounded-lg border-2 border-blue-300 cursor-pointer hover:from-purple-100 hover:to-purple-150 transition-all shadow-sm"
                      onClick={() => setIsCustomCityAirportsCollapsed(!isCustomCityAirportsCollapsed)}
                    >
                      {isCustomCityAirportsCollapsed ? (
                        <Folder className="w-5 h-5 text-blue-500" />
                      ) : (
                        <FolderOpen className="w-5 h-5 text-blue-500" />
                      )}
                      {isCustomCityAirportsCollapsed ? (
                        <ChevronRight className="w-4 h-4 text-blue-500" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-blue-500" />
                      )}
                      <span className="text-sm font-bold text-purple-700">自建城市机场</span>
                      <span className="text-xs text-purple-500 font-medium">({buildableCitiesCount}个可建设)</span>
                      <span className="text-xs text-blue-500 ml-auto">点击展开</span>
                    </div>
                    
                    {/* 展开内容 */}
                    {!isCustomCityAirportsCollapsed && (
                      <div className="mt-2">
                        <div className="flex gap-2 overflow-hidden">
                          {/* A-Z 索引侧边栏 */}
                          <div className="w-8 shrink-0 flex flex-col items-center py-1 bg-gray-50 rounded-lg overflow-y-auto max-h-[300px]">
                            <button
                              className={`w-6 h-5 text-xs font-medium rounded transition-colors ${
                                selectedLetter === 'all' ? 'bg-blue-500 text-white' : 'hover:bg-gray-200'
                              }`}
                              onClick={() => setSelectedLetter('all')}
                            >
                              全
                            </button>
                            <div className="w-4 h-px bg-gray-300 my-1" />
                            {'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((letter) => {
                              const isActive = activeLetters.includes(letter);
                              return (
                                <button
                                  key={letter}
                                  className={`w-6 h-5 text-xs font-medium rounded transition-colors ${
                                    selectedLetter === letter
                                      ? 'bg-blue-500 text-white'
                                      : isActive
                                        ? 'hover:bg-gray-200 text-gray-700'
                                        : 'text-gray-300 cursor-not-allowed'
                                  }`}
                                  onClick={() => isActive && scrollToLetter(letter)}
                                  disabled={!isActive}
                                >
                                  {letter}
                                </button>
                              );
                            })}
                          </div>

                          {/* 城市列表区域 */}
                          <div className="flex-1 space-y-2" ref={cityListRef}>
                            {/* 搜索和筛选 */}
                            <div className="bg-gray-50 p-2 rounded-lg space-y-2">
                              <div className="flex gap-2">
                                <div className="relative flex-1">
                                  <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                                  <input
                                    type="text"
                                    placeholder="搜索城市名称或省份..."
                                    className="w-full pl-8 pr-3 py-1.5 text-sm border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    value={citySearchTerm}
                                    onChange={(e) => setCitySearchTerm(e.target.value)}
                                  />
                                  {citySearchTerm && (
                                    <button
                                      className="absolute right-2 top-1/2 -translate-y-1/2"
                                      onClick={() => setCitySearchTerm('')}
                                    >
                                      <X className="w-4 h-4 text-gray-400 hover:text-gray-600" />
                                    </button>
                                  )}
                                </div>
                              </div>
                              <div className="flex gap-2 flex-wrap">
                                <select
                                  className="px-2 py-1 text-xs border rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                                  value={selectedProvince}
                                  onChange={(e) => setSelectedProvince(e.target.value)}
                                >
                                  <option value="all">全部省份</option>
                                  {provinces.map(province => (
                                    <option key={province} value={province}>{province}</option>
                                  ))}
                                </select>
                                <select
                                  className="px-2 py-1 text-xs border rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                                  value={selectedTier}
                                  onChange={(e) => setSelectedTier(e.target.value)}
                                >
                                  <option value="all">全部类型</option>
                                  <option value="hub">🌟 枢纽</option>
                                  <option value="trunk">✈️ 干线</option>
                                  <option value="regional">🛩️ 支线</option>
                                </select>
                              </div>
                            </div>
                            
                            <div className="text-xs text-gray-500 flex justify-between">
                              <span>可建设城市: {buildableCitiesCount} 个</span>
                              <span>当前显示: {filteredCities.length} 个</span>
                            </div>
                            
                            {filteredCities.length === 0 ? (
                              <div className="text-center py-8 text-gray-500">
                                <div className="text-4xl mb-2">🔍</div>
                                <div>没有找到符合条件的城市</div>
                                <div className="text-xs mt-1">尝试调整搜索条件</div>
                              </div>
                            ) : (
                              /* 按字母分组显示城市 */
                              Array.from(groupedCities.entries())
                                .sort(([a], [b]) => a.localeCompare(b))
                                .map(([letter, cities]) => (
                                  <div key={letter} id={`city-letter-${letter}`}>
                                    {/* 字母标题 */}
                                    <div className="sticky top-0 bg-gradient-to-r from-blue-50 to-indigo-50 px-3 py-1.5 rounded-t-lg border-b border-blue-200 z-10">
                                      <span className="text-sm font-bold text-blue-600">{letter}</span>
                                      <span className="text-xs text-gray-500 ml-2">({cities.length}个城市)</span>
                                    </div>
                                    {/* 城市列表 */}
                                    <div className="space-y-1 mb-2">
                                      {cities.map((city) => {
                                        const tier = getCityTier(city);
                                        const unlockCost = getCityUnlockCost(city);
                                        const baseIncome = getCityBaseIncome(city);
                                        const canBuild = gameState.money >= unlockCost;

                                        return (
                                          <div
                                            key={city.id}
                                            className="rounded-lg p-2 border bg-white hover:shadow-md transition-all"
                                          >
                                            <div className="flex items-center justify-between">
                                              <div className="flex items-center gap-2">
                                                <span className="text-lg">
                                                  {tier === 'hub' ? '🌟' : tier === 'trunk' ? '✈️' : '🛩️'}
                                                </span>
                                                <div>
                                                  <div className="font-medium text-sm">{city.name}</div>
                                                  <div className="flex items-center gap-2 text-xs text-gray-500">
                                                    <span>{city.province}</span>
                                                    <span>·</span>
                                                    <span className="flex items-center gap-1">
                                                      <Users className="w-3 h-3" />
                                                      {city.population}万
                                                    </span>
                                                    <span className="flex items-center gap-1">
                                                      <TrendingUp className="w-3 h-3" />
                                                      {city.gdp}亿
                                                    </span>
                                                  </div>
                                                </div>
                                              </div>
                                              <div className="text-right">
                                                <div className="text-xs text-orange-600 font-bold">{unlockCost.toLocaleString()} 💰</div>
                                                <div className="text-xs text-green-600">+{baseIncome}/秒</div>
                                              </div>
                                            </div>
                                            {onBuildCustomAirport && (
                                              <Button
                                                size="sm"
                                                className="w-full mt-2 bg-gradient-to-r from-green-500 to-teal-500 text-white text-xs"
                                                onClick={() => canBuild && handleOpenNamingDialog(city)}
                                                disabled={!canBuild}
                                              >
                                                {canBuild ? '🏗️ 建设机场' : '💰 资金不足'}
                                              </Button>
                                            )}
                                          </div>
                                        );
                                      })}
                                    </div>
                                  </div>
                                ))
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </>
              ) : null}
            </TabsContent>

            {/* 解锁航线 */}
            <TabsContent value="routes" className="p-2 md:p-4">
              <div className="mb-3 text-sm text-gray-600">
                已解锁: {unlockedRoutesCount} / {allRoutes.length} 条航线
              </div>
              {allRoutes.length === 0 ? (
                <div className="text-center py-12 text-gray-500">
                  <div className="text-4xl mb-2">🔒</div>
                  <div>需要先解锁更多机场才能显示航线</div>
                </div>
              ) : (
                /* 带字母索引的布局 */
                <div className="flex gap-2">
                  {/* A-Z 索引侧边栏 */}
                  <div className="w-8 shrink-0 flex flex-col items-center py-1 bg-purple-50 rounded-lg overflow-y-auto max-h-[300px]">
                    <button
                      className={`w-6 h-5 text-xs font-medium rounded transition-colors ${
                        selectedRouteLetter === 'all' ? 'bg-purple-500 text-white' : 'hover:bg-gray-200'
                      }`}
                      onClick={() => setSelectedRouteLetter('all')}
                    >
                      全
                    </button>
                    <div className="w-4 h-px bg-gray-300 my-1" />
                    {'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((letter) => {
                      const isActive = activeRouteLetters.includes(letter);
                      return (
                        <button
                          key={letter}
                          className={`w-6 h-5 text-xs font-medium rounded transition-colors ${
                            selectedRouteLetter === letter
                              ? 'bg-purple-500 text-white'
                              : isActive
                                ? 'hover:bg-gray-200 text-gray-700'
                                : 'text-gray-300 cursor-not-allowed'
                          }`}
                          onClick={() => isActive && scrollToRouteLetter(letter)}
                          disabled={!isActive}
                        >
                          {letter}
                        </button>
                      );
                    })}
                  </div>

                  {/* 航线列表区域 */}
                  <div className="flex-1 space-y-2" ref={routeListRef}>
                    {filteredRoutes.length === 0 ? (
                      <div className="text-center py-8 text-gray-500">
                        <div className="text-4xl mb-2">🔍</div>
                        <div>没有找到符合条件的航线</div>
                      </div>
                    ) : (
                      /* 按字母分组显示航线 */
                      Array.from(groupedRoutes.entries())
                        .filter(([letter]) => selectedRouteLetter === 'all' || letter === selectedRouteLetter)
                        .sort(([a], [b]) => a.localeCompare(b))
                        .map(([letter, routes]) => (
                          <div key={letter} id={`route-letter-${letter}`}>
                            {/* 字母标题 */}
                            <div className="sticky top-0 bg-gradient-to-r from-purple-50 to-pink-50 px-3 py-1.5 rounded-t-lg border-b border-purple-200 z-10">
                              <span className="text-sm font-bold text-purple-600">{letter}</span>
                              <span className="text-xs text-gray-500 ml-2">({new Set(routes.map(r => r.route.id)).size}条航线)</span>
                            </div>
                            {/* 航线列表 */}
                            <div className="space-y-2 mb-2">
                              {routes.map((routeItem) => {
                                const route = routeItem.route;
                                const isFromCurrentLetter = routeItem.isFromCurrentLetter;
                                const fromAirport = gameState.airports.find((a) => a.id === route.fromAirportId);
                                const toAirport = gameState.airports.find((a) => a.id === route.toAirportId);
                                if (!fromAirport || !toAirport) return null;

                                // 根据当前字母决定显示的城市和颜色
                                // isFromCurrentLetter = true: 当前字母是起点，显示 "起点→终点"，起点蓝色，终点绿色
                                // isFromCurrentLetter = false: 当前字母是终点，显示 "终点←起点"，终点蓝色，起点绿色
                                const displayFromCity = isFromCurrentLetter ? fromAirport : toAirport;
                                const displayToCity = isFromCurrentLetter ? toAirport : fromAirport;
                                const arrowIcon = isFromCurrentLetter ? '→' : '←';

                                const isUnlocked = gameState.routes.find(r => r.id === route.id)?.unlocked || false;
                                const canUnlock = gameState.money >= route.unlockCost;
                                
                                // 检查机场是否有必要的飞行区和航站区设施（六个基础设施）
                                const checkAirportFacilities = (airportId: string) => {
                                  const airportFacilities = gameState.facilities.filter(f => f.airportId === airportId);
                                  const hasRunway = airportFacilities.some(f => f.type === 'flight-runway');
                                  const hasTower = airportFacilities.some(f => f.type === 'flight-tower');
                                  const hasApron = airportFacilities.some(f => f.type === 'flight-apron');
                                  const hasGate = airportFacilities.some(f => f.type === 'terminal-gate');
                                  const hasLounge = airportFacilities.some(f => f.type === 'terminal-lounge');
                                  const hasSecurity = airportFacilities.some(f => f.type === 'terminal-security');
                                  
                                  const missing: string[] = [];
                                  if (!hasRunway) missing.push('跑道');
                                  if (!hasTower) missing.push('塔台');
                                  if (!hasApron) missing.push('停机坪');
                                  if (!hasGate) missing.push('登机口');
                                  if (!hasLounge) missing.push('候机厅');
                                  if (!hasSecurity) missing.push('安检通道');
                                  
                                  return { 
                                    hasAll: hasRunway && hasTower && hasApron && hasGate && hasLounge && hasSecurity, 
                                    missing 
                                  };
                                };
                                
                                // 检查两端机场设施
                                const fromFacilities = checkAirportFacilities(route.fromAirportId);
                                const toFacilities = checkAirportFacilities(route.toAirportId);
                                
                                // 检查是否有飞机可以运营
                                const hasAircraft = gameState.ownedAircraft.some(a => 
                                  a.airportId === route.fromAirportId || a.airportId === route.toAirportId
                                );

                                return (
                                  <div
                                    key={`${route.id}-${isFromCurrentLetter ? 'from' : 'to'}`}
                                    className={`rounded-lg p-2 md:p-3 border shadow-sm transition-all ${
                                      isUnlocked 
                                        ? 'bg-purple-50 border-purple-300 opacity-75' 
                                        : 'bg-white hover:shadow-md'
                                    }`}
                                  >
                                    <div className="flex items-center gap-2 flex-wrap">
                                      {/* 起点城市 - 当前字母对应的城市用蓝色 */}
                                      <div className="flex items-center gap-1 md:gap-2 min-w-0 flex-1">
                                        <span className="text-lg md:text-xl shrink-0">{getCountryFlag(displayFromCity.country || 'CN')}</span>
                                        <div className="min-w-0">
                                          <div className={`font-medium text-xs md:text-sm truncate ${isFromCurrentLetter ? 'text-blue-600' : 'text-green-600'}`}>
                                            {displayFromCity.city}
                                            <span className="text-xs ml-1 opacity-70">{isFromCurrentLetter ? '(起)' : '(终)'}</span>
                                          </div>
                                          <div className="text-xs text-gray-500 hidden sm:block truncate">{displayFromCity.name} (Lv.{displayFromCity.level})</div>
                                        </div>
                                      </div>
                                      <div className="flex flex-col items-center gap-1 px-2 md:px-4 shrink-0">
                                        <div className="text-gray-400 text-lg font-bold">{arrowIcon}</div>
                                        <div className="text-xs text-gray-400">{route.distance}km</div>
                                      </div>
                                      {/* 终点城市 - 非当前字母对应的城市用绿色 */}
                                      <div className="flex items-center gap-1 md:gap-2 min-w-0 flex-1 justify-end">
                                        <div className="text-right min-w-0">
                                          <div className={`font-medium text-xs md:text-sm truncate ${isFromCurrentLetter ? 'text-green-600' : 'text-blue-600'}`}>
                                            {displayToCity.city}
                                            <span className="text-xs ml-1 opacity-70">{isFromCurrentLetter ? '(终)' : '(起)'}</span>
                                          </div>
                                          <div className="text-xs text-gray-500 hidden sm:block truncate">{displayToCity.name} (Lv.{displayToCity.level})</div>
                                        </div>
                                        <span className="text-lg md:text-xl shrink-0">{getCountryFlag(displayToCity.country || 'CN')}</span>
                                      </div>
                                      {isUnlocked && (
                                        <span className="bg-purple-100 text-purple-800 text-xs font-bold px-2 py-0.5 rounded-full flex items-center gap-1 shrink-0">
                                          <Check className="w-3 h-3" /> 已解锁
                                        </span>
                                      )}
                                    </div>
                                    {!isUnlocked && (
                                      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mt-2 md:mt-3 pt-2 md:pt-3 border-t gap-2">
                                        <div className="flex items-center gap-2 md:gap-3 text-xs flex-wrap">
                                          <span className="text-green-600 whitespace-nowrap">票务: {calculateTicketPrice(route.distance)}💰</span>
                                          <span className="text-blue-600 whitespace-nowrap">容量: {route.capacity}人</span>
                                          <span className="text-orange-600 whitespace-nowrap">
                                            航线: {getAirportRouteCount(fromAirport.id)}/{getAirportMaxRoutes(fromAirport.level, fromAirport.terminals?.length || 0)} / {getAirportRouteCount(toAirport.id)}/{getAirportMaxRoutes(toAirport.level, toAirport.terminals?.length || 0)}
                                          </span>
                                        </div>
                                        <Button
                                          size="sm"
                                          className="bg-gradient-to-r from-purple-500 to-pink-500 text-white text-xs h-7 px-2 md:px-3 shrink-0"
                                          onClick={() => {
                                            // 检查机场是否已解锁
                                            if (!fromAirport.unlocked) {
                                              onShowRouteWarning?.(`${fromAirport.city}机场尚未解锁，请先解锁该机场。`);
                                              return;
                                            }
                                            if (!toAirport.unlocked) {
                                              onShowRouteWarning?.(`${toAirport.city}机场尚未解锁，请先解锁该机场。`);
                                              return;
                                            }
                                            // 检查金币是否足够
                                            if (gameState.money < route.unlockCost) {
                                              onShowRouteWarning?.(`金币不足！开通该航线需要 ${formatMoney(route.unlockCost)}，当前金币 ${formatMoney(gameState.money)}。`);
                                              return;
                                            }
                                            // 检查两端机场设施
                                            if (!fromFacilities.hasAll) {
                                              onShowRouteWarning?.(`${fromAirport.city}机场缺少基础设施：${fromFacilities.missing.join('、')}。请先建设机场飞行区和航站区基础设施。`);
                                              return;
                                            }
                                            if (!toFacilities.hasAll) {
                                              onShowRouteWarning?.(`${toAirport.city}机场缺少基础设施：${toFacilities.missing.join('、')}。请先建设机场飞行区和航站区基础设施。`);
                                              return;
                                            }
                                            // 检查是否有飞机
                                            if (!hasAircraft) {
                                              onShowRouteWarning?.(`请在${fromAirport.city}或${toAirport.city}机场购买飞机后才能运营航线。`);
                                              return;
                                            }
                                            // 检查机场航线数量限制
                                            const fromRouteCount = getAirportRouteCount(fromAirport.id);
                                            const toRouteCount = getAirportRouteCount(toAirport.id);
                                            const fromMaxRoutes = getAirportMaxRoutes(fromAirport.level, fromAirport.terminals?.length || 0);
                                            const toMaxRoutes = getAirportMaxRoutes(toAirport.level, toAirport.terminals?.length || 0);
                                            
                                            if (fromRouteCount >= fromMaxRoutes) {
                                              onShowRouteWarning?.(`${fromAirport.city}机场航线数量已达上限（${fromRouteCount}/${fromMaxRoutes}），请升级机场或建设航站楼后再开通新航线。`);
                                              return;
                                            }
                                            if (toRouteCount >= toMaxRoutes) {
                                              onShowRouteWarning?.(`${toAirport.city}机场航线数量已达上限（${toRouteCount}/${toMaxRoutes}），请升级机场或建设航站楼后再开通新航线。`);
                                              return;
                                            }
                                            // 通过检查，解锁航线（传递航线数据以支持动态航线）
                                            onUnlockRoute(route.id, {
                                              fromAirportId: route.fromAirportId,
                                              toAirportId: route.toAirportId,
                                              distance: route.distance,
                                              passengerPrice: route.passengerPrice,
                                              ticketPrice: route.ticketPrice,
                                              cargoPrice: route.cargoPrice,
                                              capacity: route.capacity,
                                              unlockCost: route.unlockCost,
                                            });
                                          }}
                                        >
                                          {gameState.money >= route.unlockCost ? `${formatMoney(route.unlockCost)} 解锁` : '金币不足'}
                                        </Button>
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        ))
                    )}
                  </div>
                </div>
              )}
            </TabsContent>

            {/* 购买飞机 */}
            <TabsContent value="aircraft" className="p-2 md:p-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2 md:gap-3">
                {/* 飞机列表 */}
                <div className="space-y-2 order-1 md:order-none">
                  <div className="flex items-center justify-between">
                    <div className="text-xs md:text-sm font-bold text-gray-700 mb-2">🛫 选择飞机</div>
                    <div className="text-xs text-gray-400 mb-2 hidden md:block">↓ 滚动查看更多</div>
                  </div>
                  <ScrollArea className="h-[40vh] md:h-[380px]">
                    <div className="grid grid-cols-3 md:grid-cols-1 gap-2 pr-2">
                      {AVAILABLE_AIRCRAFTS.map((aircraft) => {
                        const isSelected = selectedAircraft === aircraft.id;
                        const canBuy = gameState.money >= aircraft.purchaseCost;

                        return (
                          <div
                            key={aircraft.id}
                            className={`rounded-lg p-2 border cursor-pointer transition-all ${
                              isSelected ? 'bg-blue-50 border-blue-400' : 'bg-white hover:bg-gray-50'
                            }`}
                            onClick={() => {
                              setSelectedAircraft(aircraft.id);
                              setSelectedAirportForAircraft(null);
                            }}
                          >
                            <div className="flex md:block items-center gap-2">
                              <span className="text-lg md:text-xl">{aircraft.icon}</span>
                              <div className="flex-1 min-w-0">
                                <div className="font-medium text-xs truncate">{aircraft.name}</div>
                                <div className="text-xs text-gray-500 hidden md:block">
                                  {aircraft.capacity}人 · {aircraft.range}km
                                </div>
                              </div>
                            </div>
                            <div className="text-xs text-green-600 mt-0 md:mt-1 font-bold">
                              {aircraft.purchaseCost} 💰
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </ScrollArea>
                </div>

                {/* 飞机详情 */}
                <div className="md:col-span-2 order-2 md:order-none">
                  {selectedAircraft ? (
                    (() => {
                      const aircraft = AVAILABLE_AIRCRAFTS.find((a) => a.id === selectedAircraft);
                      if (!aircraft) return null;

                      return (
                        <div className="space-y-3">
                          {/* 飞机信息 */}
                          <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg p-3">
                            <div className="flex items-center gap-3">
                              <span className="text-4xl">{aircraft.icon}</span>
                              <div>
                                <div className="font-bold text-lg">{aircraft.name}</div>
                                <div className="text-sm text-gray-600">{aircraft.type}</div>
                              </div>
                            </div>
                            <div className="grid grid-cols-3 gap-2 mt-3">
                              <div className="bg-white rounded-lg p-2 text-center">
                                <div className="text-xs text-gray-500">载客量</div>
                                <div className="font-bold text-blue-600">{aircraft.capacity}</div>
                              </div>
                              <div className="bg-white rounded-lg p-2 text-center">
                                <div className="text-xs text-gray-500">航程</div>
                                <div className="font-bold text-blue-600">{aircraft.range}km</div>
                              </div>
                              <div className="bg-white rounded-lg p-2 text-center">
                                <div className="text-xs text-gray-500">速度</div>
                                <div className="font-bold text-blue-600">{aircraft.speed}km/h</div>
                              </div>
                            </div>
                          </div>

                          {/* 选择基地机场 */}
                          <div>
                            <div className="text-sm font-bold text-gray-700 mb-2">✈️ 选择基地机场</div>
                            <div className="grid grid-cols-2 gap-2 max-h-60 overflow-y-auto">
                              {gameState.airports.filter((a) => a.unlocked).map((airport) => {
                                const isSelected = selectedAirportForAircraft === airport.id;

                                return (
                                  <div
                                    key={airport.id}
                                    className={`rounded-lg p-2 border cursor-pointer transition-all ${
                                      isSelected ? 'bg-green-50 border-green-400' : 'bg-white hover:bg-gray-50'
                                    }`}
                                    onClick={() => setSelectedAirportForAircraft(airport.id)}
                                  >
                                    <div className="flex items-center gap-2">
                                      <span className="text-lg">
                                        {airport.isSuperHub ? '⭐' : airport.tier === 'hub' ? '🌟' : airport.tier === 'trunk' ? '✈️' : '🛩️'}
                                      </span>
                                      <div>
                                        <div className="font-medium text-xs">{airport.city}</div>
                                        <div className="text-xs text-gray-500">{airport.name}</div>
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>

                          {/* 购买按钮 */}
                          <Button
                            className="w-full bg-gradient-to-r from-blue-500 to-indigo-500 text-white"
                            onClick={handleBuyAircraft}
                            disabled={!selectedAirportForAircraft || gameState.money < aircraft.purchaseCost}
                          >
                            {selectedAirportForAircraft
                              ? gameState.money >= aircraft.purchaseCost
                                ? `💰 ${formatMoney(aircraft.purchaseCost)} 购买`
                                : '金币不足'
                              : '请选择基地机场'}
                          </Button>
                        </div>
                      );
                    })()
                  ) : (
                    <div className="h-full flex items-center justify-center text-gray-400">
                      <div className="text-center">
                        <div className="text-4xl mb-2">🛫</div>
                        <div>请选择要购买的飞机</div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </TabsContent>
          </ScrollArea>
        </Tabs>
      </DialogContent>
    </Dialog>
    
    {/* 机场命名弹窗 */}
    <AirportNamingDialog
      isOpen={showNamingDialog}
      city={selectedCity}
      existingAirportsInCity={selectedCity ? gameState.airports.filter(a => a.city === selectedCity.name && a.unlocked).length : 0}
      onClose={() => setShowNamingDialog(false)}
      onConfirm={handleNamingConfirm}
    />
    </>
  );
}
