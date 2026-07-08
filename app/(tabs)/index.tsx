import React, { useState, useEffect, useRef } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, StatusBar, Dimensions, Animated } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import AsyncStorage from '@react-native-async-storage/async-storage';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const SHIP_WIDTH = 60;
const SHIP_HEIGHT = 60;
const SHIP_BOTTOM_OFFSET = 120;
const MOVE_STEP = 30;

const ASTEROID_SIZE = 44;
const BASE_FALL_SPEED = 8;
const SPEED_INCREMENT_PER_POINT = 0.4;
const MAX_FALL_SPEED = 22;
const TICK_INTERVAL = 50;

const ASTEROIDS_PER_LEVEL = 7;
const MAX_ASTEROIDS = 4;

const SHIP_TOP = SCREEN_HEIGHT - SHIP_BOTTOM_OFFSET - SHIP_HEIGHT;
const SHIP_BOTTOM = SCREEN_HEIGHT - SHIP_BOTTOM_OFFSET;

const HIGH_SCORE_KEY = 'SPACE_ESCAPE_HIGH_SCORE';

interface Asteroid {
  id: number;
  x: number;
  y: number;
}

const randomX = (): number => Math.random() * (SCREEN_WIDTH - ASTEROID_SIZE);

export default function HomeScreen() {
  const [score, setScore] = useState<number>(0);
  const [highScore, setHighScore] = useState<number>(0);
  const [shipPositionX, setShipPositionX] = useState<number>((SCREEN_WIDTH - SHIP_WIDTH) / 2);
  const [asteroids, setAsteroids] = useState<Asteroid[]>([{ id: 0, x: randomX(), y: 0 }]);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isGameOver, setIsGameOver] = useState<boolean>(false);

  const shipPositionXRef = useRef<number>(shipPositionX);
  shipPositionXRef.current = shipPositionX;

  const highScoreRef = useRef<number>(highScore);
  highScoreRef.current = highScore;

  const scoreRef = useRef<number>(score);
  scoreRef.current = score;

  const nextIdRef = useRef<number>(1);

  const shipAnim = useRef(new Animated.Value(shipPositionX)).current;
  const rotateAnim = useRef(new Animated.Value(0)).current;
  const flameAnim = useRef(new Animated.Value(1)).current;
  const overlayOpacity = useRef(new Animated.Value(0)).current;
  const startButtonScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const loadHighScore = async () => {
      try {
        const storedValue = await AsyncStorage.getItem(HIGH_SCORE_KEY);
        if (storedValue !== null) {
          setHighScore(parseInt(storedValue, 10));
        }
      } catch (error) {
        console.log('Failed to load high score:', error);
      }
    };
    loadHighScore();
  }, []);

  useEffect(() => {
    Animated.timing(shipAnim, {
      toValue: shipPositionX,
      duration: 150,
      useNativeDriver: false,
    }).start();
  }, [shipPositionX]);

  useEffect(() => {
    if (isPlaying) {
      rotateAnim.setValue(0);
      Animated.loop(
        Animated.timing(rotateAnim, {
          toValue: 1,
          duration: 1500,
          useNativeDriver: true,
        })
      ).start();
    }
  }, [isPlaying]);

  useEffect(() => {
    const flicker = Animated.loop(
      Animated.sequence([
        Animated.timing(flameAnim, { toValue: 1.4, duration: 150, useNativeDriver: true }),
        Animated.timing(flameAnim, { toValue: 1, duration: 150, useNativeDriver: true }),
      ])
    );
    flicker.start();
    return () => flicker.stop();
  }, []);

  useEffect(() => {
    if (isGameOver) {
      Animated.timing(overlayOpacity, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }).start();
    } else {
      overlayOpacity.setValue(0);
    }
  }, [isGameOver]);

  const saveHighScoreIfNeeded = async (finalScore: number) => {
    if (finalScore > highScoreRef.current) {
      setHighScore(finalScore);
      try {
        await AsyncStorage.setItem(HIGH_SCORE_KEY, finalScore.toString());
      } catch (error) {
        console.log('Failed to save high score:', error);
      }
    }
  };

  const createAsteroid = (): Asteroid => {
    const newAsteroid = { id: nextIdRef.current, x: randomX(), y: 0 };
    nextIdRef.current += 1;
    return newAsteroid;
  };

  const getRequiredAsteroidCount = (currentScore: number): number => {
    const level = Math.floor(currentScore / ASTEROIDS_PER_LEVEL) + 1;
    return Math.min(level, MAX_ASTEROIDS);
  };

  const resetGame = () => {
    nextIdRef.current = 1;
    setScore(0);
    scoreRef.current = 0;
    setAsteroids([{ id: 0, x: randomX(), y: 0 }]);
    setShipPositionX((SCREEN_WIDTH - SHIP_WIDTH) / 2);
    setIsGameOver(false);
    setIsPlaying(true);
  };

  const moveLeft = () => {
    setShipPositionX((prevX: number) => Math.max(prevX - MOVE_STEP, 0));
  };

  const moveRight = () => {
    setShipPositionX((prevX: number) => Math.min(prevX + MOVE_STEP, SCREEN_WIDTH - SHIP_WIDTH));
  };

  const checkCollision = (asteroidLeft: number, asteroidTop: number): boolean => {
    const asteroidRight = asteroidLeft + ASTEROID_SIZE;
    const asteroidBottom = asteroidTop + ASTEROID_SIZE;
    const shipLeft = shipPositionXRef.current;
    const shipRight = shipLeft + SHIP_WIDTH;

    const overlapsHorizontally = asteroidLeft < shipRight && asteroidRight > shipLeft;
    const overlapsVertically = asteroidTop < SHIP_BOTTOM && asteroidBottom > SHIP_TOP;

    return overlapsHorizontally && overlapsVertically;
  };

  const getCurrentFallSpeed = (): number => {
    const calculatedSpeed = BASE_FALL_SPEED + scoreRef.current * SPEED_INCREMENT_PER_POINT;
    return Math.min(calculatedSpeed, MAX_FALL_SPEED);
  };

  useEffect(() => {
    if (!isPlaying || isGameOver) return;

    const gameLoop = setInterval(() => {
      setAsteroids((prevAsteroids: Asteroid[]) => {
        const currentFallSpeed = getCurrentFallSpeed();
        const updatedAsteroids: Asteroid[] = [];
        let scoreIncrement = 0;
        let crashed = false;

        for (const asteroid of prevAsteroids) {
          if (crashed) {
            updatedAsteroids.push(asteroid);
            continue;
          }

          const newY = asteroid.y + currentFallSpeed;

          if (checkCollision(asteroid.x, newY)) {
            crashed = true;
            updatedAsteroids.push(asteroid);
            continue;
          }

          if (newY >= SHIP_BOTTOM) {
            scoreIncrement += 1;
            updatedAsteroids.push({ id: asteroid.id, x: randomX(), y: 0 });
          } else {
            updatedAsteroids.push({ id: asteroid.id, x: asteroid.x, y: newY });
          }
        }

        if (crashed) {
          setIsGameOver(true);
          setIsPlaying(false);
          setScore((currentScore: number) => {
            saveHighScoreIfNeeded(currentScore);
            return currentScore;
          });
          return updatedAsteroids;
        }

        if (scoreIncrement > 0) {
          const newScore = scoreRef.current + scoreIncrement;
          scoreRef.current = newScore;
          setScore(newScore);

          const requiredCount = getRequiredAsteroidCount(newScore);
          while (updatedAsteroids.length < requiredCount) {
            updatedAsteroids.push(createAsteroid());
          }
        }

        return updatedAsteroids;
      });
    }, TICK_INTERVAL);

    return () => clearInterval(gameLoop);
  }, [isPlaying, isGameOver]);

  const spin = rotateAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const handleStartPressIn = () => {
    Animated.spring(startButtonScale, { toValue: 0.92, useNativeDriver: true }).start();
  };
  const handleStartPressOut = () => {
    Animated.spring(startButtonScale, { toValue: 1, friction: 3, useNativeDriver: true }).start();
  };

  return (
    <LinearGradient colors={['#0B0D2A', '#181B4D', '#2C1B54']} style={styles.container}>
      <StatusBar barStyle="light-content" />

      <Text style={styles.title}>Space Escape Runner</Text>

      <LinearGradient colors={['#1E2260', '#141636']} style={styles.scoreCard}>
        <Text style={styles.scoreLabel}>Current Score</Text>
        <Text style={styles.scoreValue}>{score}</Text>
        <View style={styles.highScoreRow}>
          <Text style={styles.starIcon}>⭐</Text>
          <Text style={styles.highScoreText}>Best: {highScore}</Text>
        </View>
      </LinearGradient>

      {!isPlaying && !isGameOver && (
        <Animated.View style={{ transform: [{ scale: startButtonScale }] }}>
          <TouchableOpacity
            onPressIn={handleStartPressIn}
            onPressOut={handleStartPressOut}
            onPress={resetGame}
            activeOpacity={0.9}
          >
            <LinearGradient colors={['#00E5FF', '#00A3C4']} style={styles.button}>
              <Text style={styles.buttonText}>Start Game</Text>
            </LinearGradient>
          </TouchableOpacity>
        </Animated.View>
      )}

      {isPlaying &&
        asteroids.map((asteroid) => (
          <Animated.View
            key={asteroid.id}
            style={[
              styles.asteroid,
              { left: asteroid.x, top: asteroid.y, transform: [{ rotate: spin }] },
            ]}
          >
            <LinearGradient colors={['#B08968', '#5C3A1B']} style={styles.asteroidGradient}>
              <View style={[styles.crater, { top: 8, left: 10, width: 8, height: 8 }]} />
              <View style={[styles.crater, { top: 20, left: 22, width: 6, height: 6 }]} />
              <View style={[styles.crater, { top: 26, left: 8, width: 5, height: 5 }]} />
            </LinearGradient>
          </Animated.View>
        ))}

      <Animated.View style={[styles.spaceship, { left: shipAnim }]}>
        <View style={styles.shipNose} />
        <LinearGradient colors={['#6FB8FF', '#3D6FD1']} style={styles.shipBody}>
          <View style={styles.cockpit} />
        </LinearGradient>
        <View style={styles.shipWings}>
          <LinearGradient colors={['#3D6FD1', '#22397A']} style={styles.wingLeft} />
          <LinearGradient colors={['#3D6FD1', '#22397A']} style={styles.wingRight} />
        </View>
        <Animated.View style={[styles.flame, { transform: [{ scaleY: flameAnim }] }]} />
      </Animated.View>

      {isPlaying && (
        <View style={styles.controls}>
          <TouchableOpacity style={styles.controlButton} onPress={moveLeft} activeOpacity={0.7}>
            <Text style={styles.controlButtonText}>◀</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.controlButton} onPress={moveRight} activeOpacity={0.7}>
            <Text style={styles.controlButtonText}>▶</Text>
          </TouchableOpacity>
        </View>
      )}

      {isGameOver && (
        <Animated.View style={[styles.gameOverOverlay, { opacity: overlayOpacity }]}>
          <Text style={styles.gameOverText}>GAME OVER</Text>
          <Text style={styles.finalScoreText}>Final Score: {score}</Text>
          <View style={styles.finalHighScoreRow}>
            <Text style={styles.starIcon}>⭐</Text>
            <Text style={styles.finalHighScoreText}>Best: {highScore}</Text>
          </View>

          <TouchableOpacity onPress={resetGame} activeOpacity={0.9}>
            <LinearGradient colors={['#00E5FF', '#00A3C4']} style={styles.restartButton}>
              <Text style={styles.buttonText}>Restart Game</Text>
            </LinearGradient>
          </TouchableOpacity>
        </Animated.View>
      )}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingTop: 60,
    paddingBottom: 30,
  },
  title: {
    fontSize: 30,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 30,
    letterSpacing: 1.5,
    textAlign: 'center',
    textShadowColor: 'rgba(0, 229, 255, 0.5)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 12,
  },
  scoreCard: {
    borderRadius: 20,
    paddingVertical: 22,
    paddingHorizontal: 44,
    alignItems: 'center',
    marginBottom: 26,
    borderWidth: 1,
    borderColor: 'rgba(140, 150, 255, 0.35)',
  },
  scoreLabel: {
    fontSize: 13,
    color: '#9CA3E8',
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 1.5,
    fontWeight: '600',
  },
  scoreValue: {
    fontSize: 46,
    fontWeight: '800',
    color: '#00E5FF',
  },
  highScoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    backgroundColor: 'rgba(255, 215, 0, 0.1)',
    paddingVertical: 4,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  starIcon: {
    fontSize: 13,
    marginRight: 5,
  },
  highScoreText: {
    fontSize: 13,
    color: '#FFD700',
    fontWeight: '700',
  },
  button: {
    paddingVertical: 16,
    paddingHorizontal: 50,
    borderRadius: 30,
    elevation: 6,
    shadowColor: '#00E5FF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 8,
  },
  buttonText: {
    color: '#0B0D2A',
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: 1,
  },

  spaceship: {
    position: 'absolute',
    bottom: SHIP_BOTTOM_OFFSET,
    width: SHIP_WIDTH,
    alignItems: 'center',
  },
  shipNose: {
    width: 0,
    height: 0,
    borderLeftWidth: 15,
    borderRightWidth: 15,
    borderBottomWidth: 26,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: '#6FB8FF',
  },
  shipBody: {
    width: 32,
    height: 36,
    borderRadius: 8,
    marginTop: -2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cockpit: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#E8FBFF',
    opacity: 0.9,
  },
  shipWings: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: 62,
    marginTop: -10,
  },
  wingLeft: {
    width: 18,
    height: 10,
    borderTopLeftRadius: 4,
    borderBottomLeftRadius: 12,
  },
  wingRight: {
    width: 18,
    height: 10,
    borderTopRightRadius: 4,
    borderBottomRightRadius: 12,
  },
  flame: {
    width: 10,
    height: 16,
    backgroundColor: '#FFA135',
    borderBottomLeftRadius: 8,
    borderBottomRightRadius: 8,
    marginTop: 2,
  },

  asteroid: {
    position: 'absolute',
    width: ASTEROID_SIZE,
    height: ASTEROID_SIZE,
  },
  asteroidGradient: {
    width: ASTEROID_SIZE,
    height: ASTEROID_SIZE,
    borderRadius: ASTEROID_SIZE / 2,
    borderWidth: 2,
    borderColor: 'rgba(60, 35, 15, 0.6)',
    overflow: 'hidden',
  },
  crater: {
    position: 'absolute',
    backgroundColor: 'rgba(50, 30, 10, 0.45)',
    borderRadius: 10,
  },

  controls: {
    position: 'absolute',
    bottom: 30,
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '60%',
  },
  controlButton: {
    backgroundColor: 'rgba(26, 29, 74, 0.85)',
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(140, 150, 255, 0.35)',
  },
  controlButtonText: {
    color: '#00E5FF',
    fontSize: 24,
    fontWeight: '800',
  },

  gameOverOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(11, 13, 42, 0.93)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  gameOverText: {
    fontSize: 38,
    fontWeight: '800',
    color: '#FF4C4C',
    marginBottom: 14,
    letterSpacing: 2,
    textShadowColor: 'rgba(255, 76, 76, 0.5)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 12,
  },
  finalScoreText: {
    fontSize: 22,
    color: '#FFFFFF',
    marginBottom: 8,
    fontWeight: '600',
  },
  finalHighScoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 30,
  },
  finalHighScoreText: {
    fontSize: 16,
    color: '#FFD700',
    fontWeight: '700',
  },
  restartButton: {
    paddingVertical: 16,
    paddingHorizontal: 50,
    borderRadius: 30,
  },
});