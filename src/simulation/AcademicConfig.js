
export const SUBJECTS = [
    {
        id: 'ai',
        name: 'Artificial Intelligence',
        shortName: 'AI',
        color: '#9573bd',
        topics: [
            'Search',
            'Probability',
            'Decision Making'
        ],
        examDay: 11,
        examHour: 10
    },
    {
        id: 'cn',
        name: 'Computer Networks',
        shortName: 'CN',
        color: '#528ab8',
        topics: [
            'Transport Layer',
            'Network Layer',
            'Link Layer'
        ],
        examDay: 12,
        examHour: 10
    },
    {
        id: 'dv',
        name: 'Data Visualization',
        shortName: 'DV',
        color: '#c77949',
        topics: [
            'Rasterization',
            'Texture Mapping',
            'Lighting'
        ],
        examDay: 14,
        examHour: 10
    }
];

export const ASSIGNMENTS = [
    {
        id: 'ai_assignment',
        subjectId: 'ai',
        name: 'AI Assignment',
        deadlineDay: 5,
        requiredProgress: 100
    },
    {
        id: 'cn_assignment',
        subjectId: 'cn',
        name: 'Networks Assignment',
        deadlineDay: 7,
        requiredProgress: 100
    },
    {
        id: 'dv_assignment',
        subjectId: 'dv',
        name: 'Visualization Assignment',
        deadlineDay: 9,
        requiredProgress: 100
    }
];

export const ACADEMIC_SETTINGS = {
    initialMastery: 0,
    maxMastery: 100,
    baseStudyGain: 15,
    baseAssignmentGain: 25,
    libraryMultiplier: 1.2,
    dormMultiplier: 0.8
};
