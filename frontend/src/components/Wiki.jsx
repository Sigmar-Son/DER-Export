import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { BookOpen, Search, Star, Users, Sword, Shield, Map, ChevronLeft, ChevronRight, Upload } from 'lucide-react';

// WikiReisen component for Reisen rules browsing
const WikiReisen = () => {
  const [rules, setRules] = useState([]);
  const [currentRuleIndex, setCurrentRuleIndex] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadRules();
  }, []);

  const loadRules = async () => {
    try {
      const response = await fetch(`${process.env.REACT_APP_BACKEND_URL}/api/dice/wiki-rules`);
      if (response.ok) {
        const data = await response.json();
        setRules(data.rules);
      } else {
        console.error('Failed to load rules:', response.status);
      }
    } catch (error) {
      console.error('Failed to load rules:', error);
    } finally {
      setLoading(false);
    }
  };

  const currentRule = rules[currentRuleIndex];

  const nextRule = () => {
    if (currentRuleIndex < rules.length - 1) {
      setCurrentRuleIndex(currentRuleIndex + 1);
    }
  };

  const prevRule = () => {
    if (currentRuleIndex > 0) {
      setCurrentRuleIndex(currentRuleIndex - 1);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-amber-700">Lade Regeln...</div>
      </div>
    );
  }

  if (rules.length === 0) {
    return (
      <div className="text-center py-12">
        <div className="bg-gradient-to-br from-amber-50 to-yellow-50 border border-amber-200 rounded-lg p-8 max-w-md mx-auto">
          <Upload className="w-12 h-12 text-amber-600 mx-auto mb-4" />
          <h3 className="text-amber-900 text-lg font-semibold mb-2">Keine Reisen-Regeln vorhanden</h3>
          <p className="text-amber-700 text-sm">
            Die Reisen-Regeln werden geladen...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h3 className="text-xl font-bold text-amber-900">Reisen</h3>
        <div className="text-sm text-amber-700">
          {currentRuleIndex + 1} von {rules.length}
        </div>
      </div>

      {/* Rule navigation */}
      <div className="flex items-center justify-between">
        <Button
          onClick={prevRule}
          disabled={currentRuleIndex === 0}
          variant="outline"
          className="border-amber-300 text-amber-800 hover:bg-amber-100"
        >
          <ChevronLeft className="w-4 h-4 mr-1" />
          Vorherige
        </Button>
        
        <div className="text-center">
          <h4 className="text-lg font-semibold text-amber-900">
            {currentRule?.title || 'Regel'}
          </h4>
        </div>
        
        <Button
          onClick={nextRule}
          disabled={currentRuleIndex === rules.length - 1}
          variant="outline"
          className="border-amber-300 text-amber-800 hover:bg-amber-100"
        >
          Nächste
          <ChevronRight className="w-4 h-4 ml-1" />
        </Button>
      </div>

      {/* Rule image display */}
      {currentRule && (
        <Card className="border-amber-200">
          <CardContent className="p-0">
            <img
              src={`${process.env.REACT_APP_BACKEND_URL}/api/dice/wiki-rules/${currentRule.id}/image`}
              alt={currentRule.title}
              className="w-full h-auto max-h-[600px] object-contain rounded"
              style={{ maxWidth: '100%' }}
            />
          </CardContent>
        </Card>
      )}

      {/* Rule list for quick navigation */}
      <Card className="border-amber-200">
        <CardHeader>
          <CardTitle className="text-amber-900 text-sm">Schnellnavigation</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2 max-h-32 overflow-y-auto">
            {rules.map((rule, index) => (
              <Button
                key={rule.id}
                onClick={() => setCurrentRuleIndex(index)}
                variant={index === currentRuleIndex ? "default" : "outline"}
                className={`text-xs justify-start ${
                  index === currentRuleIndex
                    ? 'bg-amber-700 hover:bg-amber-800 text-white'
                    : 'border-amber-300 text-amber-800 hover:bg-amber-100'
                }`}
              >
                {rule.title}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

const Wiki = ({ sessionData }) => {
  const [activeSection, setActiveSection] = useState('reisen');

  const sections = [
    { id: 'reisen', title: 'Reisen', icon: Map }
  ];

  const renderContent = () => {
    return <WikiReisen />;
  };

  return (
    <div className="w-full h-full">
      <Card className="bg-gradient-to-br from-amber-50 to-yellow-50 border-amber-200 shadow-lg h-full">
        <CardHeader>
          <CardTitle className="text-amber-900 text-lg flex items-center gap-2">
            <BookOpen className="w-5 h-5" />
            Wiki - Der eine Ring
          </CardTitle>
        </CardHeader>
        <CardContent className="flex gap-6 h-full overflow-hidden">
          {/* Navigation Sidebar */}
          <div className="w-48 flex-shrink-0">
            <div className="space-y-2">
              {sections.map((section) => {
                const Icon = section.icon;
                return (
                  <Button
                    key={section.id}
                    onClick={() => setActiveSection(section.id)}
                    variant={activeSection === section.id ? "default" : "outline"}
                    className={`w-full justify-start text-sm ${
                      activeSection === section.id
                        ? 'bg-amber-700 hover:bg-amber-800 text-white'
                        : 'border-amber-300 text-amber-800 hover:bg-amber-100'
                    }`}
                  >
                    <Icon className="w-4 h-4 mr-2" />
                    {section.title}
                  </Button>
                );
              })}
            </div>
          </div>
          
          {/* Content Area */}
          <div className="flex-1 overflow-y-auto pr-4">
            {renderContent()}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default Wiki;