'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ChevronRight, ChevronLeft, X, Plane, Building2, Map, ShoppingBag, Trophy, ClipboardList, Diamond, BarChart3, Video, Star } from 'lucide-react';

interface GuideStep {
  id: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  details: string[];
  highlight?: string;
  tips?: string[];
}

const guideSteps: GuideStep[] = [
  {
    id: 'welcome',
    title: '🎮 欢迎来到机场大亨！',
    description: '您将扮演一位航空公司的CEO，从零开始建设机场、购买飞机、开通航线，最终打造属于您的航空帝国！',
    icon: <Plane className="w-8 h-8" />,
    details: [
      '🏭 建设和管理全球机场网络',
      '✈️ 购买各种类型的飞机',
      '🌍 开通国内和国际航线',
      '💰 累积财富，扩大规模',
      '🏆 与其他玩家竞争排行榜',
    ],
    tips: ['游戏会自动保存进度，下次访问自动继续'],
  },
  {
    id: 'resources',
    title: '💰 资源与货币',
    description: '游戏中有两种主要货币：金币和钻石',
    icon: <Diamond className="w-8 h-8" />,
    details: [
      '💰 金币：主要货币，用于购买机场、飞机、建设设施',
      '💎 钻石：珍贵货币，可兑换大量金币（1💎 = 1万💰）',
      '📈 金币通过航线收入、设施收益自动累积',
      '🎬 观看广告可获得钻石奖励',
    ],
    highlight: '点击状态栏的💎钻石可兑换金币',
  },
  {
    id: 'airport',
    title: '🛫 机场管理',
    description: '机场是您的航空帝国基础，点击地图上的机场图标进入管理',
    icon: <Building2 className="w-8 h-8" />,
    details: [
      '📍 北京和上海机场初始已解锁',
      '🏗️ 建设设施：登机口、候机厅、跑道等',
      '⬆️ 升级设施可大幅提高收入',
      '🌟 枢纽机场容量更大，价格更高',
      '💼 可出售已解锁的机场回笼资金',
    ],
    highlight: '点击地图上的绿色圆点进入机场',
    tips: ['建议优先升级登机口和候机厅，收益最高'],
  },
  {
    id: 'facilities',
    title: '🏗️ 设施建设',
    description: '机场设施分为收入设施和基础设施两类',
    icon: <Building2 className="w-8 h-8" />,
    details: [
      '💰 收入设施：登机口、候机厅、免税店等',
      '🔧 基础设施：跑道、塔台、消防站等（必需）',
      '📈 设施等级越高，收入越多',
      '⚠️ 开通航线需要6个基础设施齐全',
    ],
    highlight: '登机口Lv.1 → Lv.2 收益翻倍！',
    tips: ['升级比新建更划算', '基础设施不产生收入但必不可少'],
  },
  {
    id: 'aircraft',
    title: '✈️ 购买飞机',
    description: '飞机是运营航线的核心，不同飞机适合不同航线',
    icon: <Plane className="w-8 h-8" />,
    details: [
      '🛩️ 小型机：ARJ21、A320，适合短途',
      '🛫 中型机：A350、B787，适合中途',
      '🛬 大型机：A380、B777，适合长途',
      '🇨🇳 C919：中国国产大飞机，特殊成就！',
      '💸 大飞机运营成本高，但收入可观',
    ],
    highlight: '点击顶部「商店」→「飞机」标签',
    tips: ['购买后记得分配到航线才能产生收益'],
  },
  {
    id: 'routes',
    title: '🛤️ 开通航线',
    description: '航线连接两个机场，是收入的主要来源',
    icon: <Map className="w-8 h-8" />,
    details: [
      '✅ 两端机场需具备6个基础设施',
      '📍 连接任意两个已解锁的机场',
      '✈️ 必须分配飞机才能运营',
      '🌍 国际航线收入更高',
      '💎 开通航线可获得钻石奖励',
    ],
    highlight: '点击顶部「商店」→「航线」标签',
    tips: ['优先开通有飞机执飞的航线', '国际航线收益是国内航线的2倍'],
  },
  {
    id: 'ad-diamonds',
    title: '🎬 看广告得钻石',
    description: '观看广告是获取钻石的主要方式',
    icon: <Video className="w-8 h-8" />,
    details: [
      '💎 点击「+XM💎」按钮观看广告',
      '📊 钻石数量与玩家等级相关',
      '📈 每5级一个档次，奖励递增',
      '🔄 系数1.09，等级越高奖励越多',
    ],
    highlight: '等级1-5：+1M💎  |  等级6-10：+1M💎',
    tips: ['钻石可兑换大量金币，快速发展'],
  },
  {
    id: 'level',
    title: '⭐ 等级系统',
    description: '通过运营航线、建设设施获得经验，提升等级',
    icon: <Star className="w-8 h-8" />,
    details: [
      '📈 运营航线获得经验值',
      '🏗️ 建设和升级设施获得经验',
      '🎁 每升一级可领取奖励',
      '🔓 等级越高，可解锁更多内容',
      '💎 高等级看广告获得更多钻石',
    ],
    highlight: '点击等级图标领取升级奖励',
  },
  {
    id: 'achievements',
    title: '🏆 成就系统',
    description: '完成各种目标获得丰厚奖励',
    icon: <Trophy className="w-8 h-8" />,
    details: [
      '💰 财富成就：累计赚取一定金币',
      '✈️ 机场成就：解锁一定数量机场',
      '🛩️ 飞机成就：拥有一定数量飞机',
      '🏗️ 设施成就：建设一定数量设施',
      '🎁 成就奖励包含金币和钻石',
    ],
    highlight: '点击顶部「成就」按钮查看',
  },
  {
    id: 'missions',
    title: '📋 任务系统',
    description: '完成任务获得额外奖励',
    icon: <ClipboardList className="w-8 h-8" />,
    details: [
      '📅 每日任务：每天刷新',
      '🎯 特殊任务：C919首飞等',
      '🎁 完成后记得领取奖励',
      '📊 底部显示今日进度统计',
    ],
    highlight: '点击顶部「任务」按钮查看',
  },
  {
    id: 'ranking',
    title: '📊 排行榜',
    description: '与其他玩家竞争，查看全球排名',
    icon: <BarChart3 className="w-8 h-8" />,
    details: [
      '🏆 按航线数量排名',
      '👥 显示前100名玩家',
      '📍 显示您的当前排名',
      '🏙️ 城市航线统计榜',
    ],
    highlight: '点击顶部「排名」按钮查看',
  },
  {
    id: 'tips',
    title: '💡 游戏技巧',
    description: '帮助您快速发展的核心技巧',
    icon: <span className="text-3xl">💡</span>,
    details: [
      '🎯 优先升级登机口、候机厅',
      '✈️ 购买飞机后立即分配航线',
      '📈 升级设施比新建更划算',
      '🌍 尽早开通国际航线',
      '💎 看广告获取钻石，兑换金币',
      '⭐ 关注成就和任务奖励',
    ],
    highlight: '祝您游戏愉快，打造航空帝国！',
  },
];

interface GameGuideProps {
  onComplete: () => void;
}

export default function GameGuide({ onComplete }: GameGuideProps) {
  const [currentStep, setCurrentStep] = useState(0);
  const [isVisible, setIsVisible] = useState(true);
  const [animateDirection, setAnimateDirection] = useState<'in' | 'out'>('in');

  const step = guideSteps[currentStep];
  const isFirstStep = currentStep === 0;
  const isLastStep = currentStep === guideSteps.length - 1;

  const handleNext = () => {
    if (isLastStep) {
      setAnimateDirection('out');
      setTimeout(() => {
        setIsVisible(false);
        onComplete();
      }, 300);
    } else {
      setAnimateDirection('out');
      setTimeout(() => {
        setCurrentStep(prev => prev + 1);
        setAnimateDirection('in');
      }, 150);
    }
  };

  const handlePrev = () => {
    if (!isFirstStep) {
      setAnimateDirection('out');
      setTimeout(() => {
        setCurrentStep(prev => prev - 1);
        setAnimateDirection('in');
      }, 150);
    }
  };

  const handleSkip = () => {
    setAnimateDirection('out');
    setTimeout(() => {
      setIsVisible(false);
      onComplete();
    }, 300);
  };

  if (!isVisible) return null;

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[9999] flex items-center justify-center p-4">
      <div 
        className={`bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-hidden transition-all duration-300 ${
          animateDirection === 'in' ? 'opacity-100 scale-100' : 'opacity-0 scale-95'
        }`}
      >
        {/* 头部 */}
        <div className="bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-500 text-white p-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-white/20 rounded-full p-2.5">
              {step.icon}
            </div>
            <div>
              <h2 className="font-bold text-lg">{step.title}</h2>
              <p className="text-sm text-blue-100">
                步骤 {currentStep + 1} / {guideSteps.length}
              </p>
            </div>
          </div>
          <button
            onClick={handleSkip}
            className="text-white/80 hover:text-white transition-colors p-2 hover:bg-white/10 rounded-full"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 内容 */}
        <div className="p-6 overflow-y-auto" style={{ maxHeight: 'calc(90vh - 200px)' }}>
          <p className="text-gray-600 text-base mb-5 leading-relaxed">{step.description}</p>

          {/* 详情列表 */}
          <div className="space-y-2.5 mb-5">
            {step.details.map((detail, index) => (
              <div
                key={index}
                className="flex items-start gap-3 p-3.5 bg-gradient-to-r from-gray-50 to-gray-100 rounded-xl border border-gray-100"
              >
                <span className="text-lg shrink-0">{detail.split(' ')[0]}</span>
                <span className="text-sm text-gray-700 leading-relaxed">{detail.split(' ').slice(1).join(' ')}</span>
              </div>
            ))}
          </div>

          {/* 小贴士 */}
          {step.tips && step.tips.length > 0 && (
            <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 mb-4">
              <div className="text-sm font-medium text-blue-700 mb-2">💡 小贴士</div>
              {step.tips.map((tip, index) => (
                <div key={index} className="text-sm text-blue-600 mb-1">• {tip}</div>
              ))}
            </div>
          )}

          {/* 高亮提示 */}
          {step.highlight && (
            <div className="bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 rounded-xl p-4 mb-5">
              <div className="flex items-center gap-2 text-amber-700">
                <span className="text-xl">👆</span>
                <span className="font-medium">{step.highlight}</span>
              </div>
            </div>
          )}

          {/* 进度条 */}
          <div className="flex gap-1.5">
            {guideSteps.map((_, index) => (
              <div
                key={index}
                className={`h-2 flex-1 rounded-full transition-all duration-300 ${
                  index === currentStep
                    ? 'bg-gradient-to-r from-blue-500 to-indigo-500 scale-y-125'
                    : index < currentStep
                    ? 'bg-blue-400'
                    : 'bg-gray-200'
                }`}
              />
            ))}
          </div>
        </div>

        {/* 底部按钮 */}
        <div className="border-t p-4 flex items-center justify-between bg-gray-50">
          <Button
            variant="outline"
            onClick={handlePrev}
            disabled={isFirstStep}
            className="min-w-[100px]"
          >
            <ChevronLeft className="w-4 h-4 mr-1" />
            上一步
          </Button>
          
          <div className="flex gap-2">
            <Button
              variant="ghost"
              onClick={handleSkip}
              className="text-gray-500"
            >
              跳过引导
            </Button>
            <Button
              onClick={handleNext}
              className="bg-gradient-to-r from-blue-500 to-indigo-500 hover:from-blue-600 hover:to-indigo-600 text-white min-w-[120px]"
            >
              {isLastStep ? '开始游戏' : '下一步'}
              {!isLastStep && <ChevronRight className="w-4 h-4 ml-1" />}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

// 帮助按钮组件
export function HelpButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="fixed bottom-20 right-4 z-50 bg-gradient-to-r from-blue-500 to-indigo-500 text-white w-12 h-12 rounded-full shadow-lg flex items-center justify-center hover:scale-110 transition-transform"
      title="游戏帮助"
    >
      <span className="text-2xl">❓</span>
    </button>
  );
}
