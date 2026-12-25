import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

interface ChipsProps {
  names: string[];
  chosen: number;
  onChoose: (index: number) => void;
  top?: boolean;
}

export function Chips({ names, chosen, onChoose, top = false }: ChipsProps) {
  return (
    <View style={[styles.row, top ? styles.top : styles.bottom]}>
      {names.map((name, i) => (
        <Pressable
          key={name}
          style={[styles.chip, i === chosen && styles.chosen]}
          onPress={() => onChoose(i)}
        >
          <Text style={[styles.name, i === chosen && styles.nameChosen]}>
            {name}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    position: 'absolute',
    left: 12,
    right: 12,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  top: { top: 56 },
  bottom: { bottom: 48 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
    backgroundColor: '#ffffff1c',
  },
  chosen: { backgroundColor: '#ffffff' },
  name: { color: '#ffffffcc', fontSize: 14, fontWeight: '600' },
  nameChosen: { color: '#07101c' },
});
